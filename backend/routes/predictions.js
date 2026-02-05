import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { authenticateToken } from '../middleware/auth.js';
import { createPrediction, getPredictionsByUserId, getPredictionById } from '../models/predictions.js';
import { spawn } from 'child_process';
import fs from 'fs';
import { generatePDF } from '../services/pdfService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'mri-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// Upload MRI scan and get prediction
router.post('/upload', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }

    const imagePath = req.file.path;
    const userId = req.user.userId;

    // Get user age
    const { getUserById } = await import('../models/users.js');
    const user = await getUserById(userId);
    const userAge = user ? user.age : 50; // Default to 50 if age not found

    // Determine Python command - using Python 3.9.13 for compatibility
    // On Windows, try to find Python 3.9 executable directly
    let pythonCommand;
    let pythonArgs = [];
    
    if (process.platform === 'win32') {
      // Try common Python 3.9 paths first
      const possiblePaths = [
        'C:\\Users\\' + process.env.USERNAME + '\\AppData\\Local\\Programs\\Python\\Python39\\python.exe',
        'C:\\Python39\\python.exe',
        'C:\\Program Files\\Python39\\python.exe',
        'C:\\Program Files (x86)\\Python39\\python.exe'
      ];
      
      // Check if any of these paths exist
      let foundPath = null;
      for (const pythonPath of possiblePaths) {
        if (fs.existsSync(pythonPath)) {
          foundPath = pythonPath;
          break;
        }
      }
      
      if (foundPath) {
        pythonCommand = foundPath;
        console.log('Using Python at:', foundPath);
      } else {
        // Fallback to py launcher (might not work with spawn)
        pythonCommand = 'py';
        pythonArgs = ['-3.9'];
        console.log('Using py launcher (may fail if not in PATH)');
      }
    } else {
      pythonCommand = 'python3.9';
    }
    
    // Get absolute path to Python script
    const scriptPath = path.join(__dirname, '../../ml-service/predict.py');
    const absoluteScriptPath = path.resolve(scriptPath);
    
    // Verify script exists
    if (!fs.existsSync(absoluteScriptPath)) {
      console.error('Python script not found at:', absoluteScriptPath);
      return res.status(500).json({ error: 'ML service script not found' });
    }
    
    // Verify image file exists
    if (!fs.existsSync(imagePath)) {
      console.error('Image file not found at:', imagePath);
      return res.status(500).json({ error: 'Uploaded image file not found' });
    }
    
    console.log('Calling Python script:', absoluteScriptPath);
    console.log('With image:', imagePath);
    console.log('User age:', userAge);
    console.log('Python command:', pythonCommand, pythonArgs);
    
    // Call Python ML service
    // Build command array: [python_exe, script_path, image_path, age]
    const commandArgs = pythonArgs.length > 0 
      ? [...pythonArgs, absoluteScriptPath, imagePath, userAge.toString()]
      : [absoluteScriptPath, imagePath, userAge.toString()];
    
    console.log('Executing:', pythonCommand, commandArgs.join(' '));
    
    const pythonProcess = spawn(pythonCommand, commandArgs, {
      cwd: path.join(__dirname, '../../ml-service'), // Set working directory to ml-service
      shell: false // Don't use shell to avoid PATH issues
    });

    let predictionData = '';
    let errorData = '';

    pythonProcess.stdout.on('data', (data) => {
      predictionData += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      errorData += data.toString();
    });

    pythonProcess.on('close', async (code) => {
      // Log all output for debugging
      console.log('Python process exited with code:', code);
      console.log('Python stdout:', predictionData);
      console.log('Python stderr:', errorData);
      
      if (code !== 0) {
        console.error('Python script error code:', code);
        console.error('Python stderr:', errorData);
        console.error('Python stdout:', predictionData);
        
        // Try to parse error if it's JSON
        let errorMessage = 'Prediction failed';
        try {
          if (errorData.trim()) {
            const errorObj = JSON.parse(errorData);
            errorMessage = errorObj.error || errorMessage;
            if (errorObj.traceback) {
              console.error('Python traceback:', errorObj.traceback);
            }
          }
        } catch (e) {
          // If not JSON, use raw error data
          errorMessage = errorData || predictionData || 'Unknown error occurred';
          // Extract error from stderr if available
          if (errorData && errorData.length > 0) {
            const lines = errorData.split('\n');
            for (const line of lines) {
              if (line.includes('Error') || line.includes('error') || line.includes('Exception')) {
                errorMessage = line;
                break;
              }
            }
          }
        }
        
        return res.status(500).json({ 
          error: errorMessage,
          details: errorData || predictionData,
          code: code
        });
      }

      if (!predictionData || predictionData.trim() === '') {
        console.error('No prediction data received from Python script');
        return res.status(500).json({ error: 'No prediction data received from ML service' });
      }

      try {
        const result = JSON.parse(predictionData.trim());
        
        // Check if result has an error field
        if (result.error) {
          console.error('Prediction result contains error:', result.error);
          return res.status(500).json({ error: result.error });
        }
        
        // Save prediction to database
        const prediction = await createPrediction(
          userId,
          imagePath,
          result.prediction_class,
          result.confidence,
          result.brain_age,
          result.heatmap_path
        );

        // Convert file paths to URLs
        // Handle both full paths and relative paths for heatmap
        let heatmapUrl = null;
        if (result.heatmap_path) {
          const heatmapBasename = path.basename(result.heatmap_path);
          // Check if heatmap file exists in backend/heatmaps directory
          const heatmapFullPath = path.join(__dirname, '../heatmaps', heatmapBasename);
          if (fs.existsSync(heatmapFullPath)) {
            heatmapUrl = `/api/heatmaps/${heatmapBasename}`;
          } else {
            // Try to use the path as-is if it's already in the heatmaps directory
            const heatmapPath = result.heatmap_path.replace(/\\/g, '/');
            if (heatmapPath.includes('heatmaps')) {
              heatmapUrl = `/api/heatmaps/${heatmapBasename}`;
            } else {
              console.warn('Heatmap file not found at expected location:', heatmapFullPath);
            }
          }
        }
        const imageUrl = `/api/uploads/${path.basename(imagePath)}`;

        res.json({
          message: 'Prediction completed',
          prediction: {
            id: prediction.id,
            prediction_class: result.prediction_class,
            prediction_label: result.prediction_label,
            confidence: result.confidence,
            brain_age: result.brain_age,
            heatmap_path: result.heatmap_path,
            heatmap_url: heatmapUrl,
            image_path: imagePath,
            image_url: imageUrl,
            created_at: prediction.created_at
          }
        });
      } catch (parseError) {
        console.error('Error parsing prediction result:', parseError);
        console.error('Raw prediction data:', predictionData);
        res.status(500).json({ 
          error: 'Failed to process prediction result',
          details: `Parse error: ${parseError.message}. Raw data: ${predictionData.substring(0, 200)}`
        });
      }
    });
    
    // Handle process errors (e.g., Python not found)
    pythonProcess.on('error', (error) => {
      console.error('Failed to start Python process:', error);
      console.error('Error code:', error.code);
      console.error('Python command attempted:', pythonCommand, pythonArgs);
      
      // Try alternative: use python.exe directly if py launcher fails
      if (process.platform === 'win32' && error.code === 'ENOENT') {
        console.log('Trying alternative: python.exe');
        // Try to find python 3.9 in common locations
        const altPythonPaths = [
          'C:\\Python39\\python.exe',
          'C:\\Program Files\\Python39\\python.exe',
          'C:\\Users\\' + process.env.USERNAME + '\\AppData\\Local\\Programs\\Python\\Python39\\python.exe'
        ];
        
        // For now, return helpful error message
        return res.status(500).json({ 
          error: `Failed to start ML service: ${error.message}`,
          details: `Python command: ${pythonCommand} ${pythonArgs.join(' ')}. Make sure Python 3.9 is installed. Try running 'py -3.9 --version' in terminal.`,
          suggestion: 'If py launcher is not working, you may need to add Python to PATH or use full path to python.exe'
        });
      }
      
      res.status(500).json({ 
        error: `Failed to start ML service: ${error.message}`,
        details: `Python command: ${pythonCommand} ${pythonArgs.join(' ')}. Make sure Python 3.9 is installed and in PATH.`
      });
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get prediction history
router.get('/history', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const predictions = await getPredictionsByUserId(userId);
    
    // Map prediction classes to labels
    const classLabels = {
      0: 'Non Demented',
      1: 'Very Mild Demented',
      2: 'Mild Demented',
      3: 'Moderate Demented'
    };

    const formattedPredictions = predictions.map(pred => ({
      ...pred,
      prediction_label: classLabels[pred.prediction_class] || 'Unknown'
    }));

    res.json({ predictions: formattedPredictions });
  } catch (error) {
    console.error('History error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Generate PDF report
router.get('/report/:predictionId', authenticateToken, async (req, res) => {
  try {
    const { predictionId } = req.params;
    const userId = req.user.userId;

    const prediction = await getPredictionById(predictionId, userId);
    if (!prediction) {
      return res.status(404).json({ error: 'Prediction not found' });
    }

    // Get user info
    const { getUserById } = await import('../models/users.js');
    const user = await getUserById(userId);

    // Class labels
    const classLabels = {
      0: 'Non Demented',
      1: 'Very Mild Demented',
      2: 'Mild Demented',
      3: 'Moderate Demented'
    };

    const predictionLabel = classLabels[prediction.prediction_class] || 'Unknown';

    // Generate PDF
    // Construct heatmap path relative to backend directory
    let heatmapPath = null;
    if (prediction.heatmap_path) {
      const heatmapBasename = path.basename(prediction.heatmap_path);
      heatmapPath = path.join(__dirname, '..', 'heatmaps', heatmapBasename);
      // Check if file exists, if not try the stored path as-is
      if (!fs.existsSync(heatmapPath)) {
        heatmapPath = prediction.heatmap_path;
      }
    }
    
    const pdfBuffer = await generatePDF({
      name: user.name,
      age: user.age,
      brainAge: prediction.brain_age,
      alzheimerStage: predictionLabel,
      confidence: prediction.confidence,
      heatmapPath: heatmapPath,
      date: prediction.created_at
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=alzheimer-report-${predictionId}.pdf`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Report generation error:', error);
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

export default router;

