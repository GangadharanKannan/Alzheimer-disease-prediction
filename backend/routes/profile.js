import express from 'express';
import { authenticateToken } from '../middleware/auth.js';
import { getUserById } from '../models/users.js';
import { getPredictionsByUserId } from '../models/predictions.js';

const router = express.Router();

// Get user profile
router.get('/', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;
    const user = await getUserById(userId);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({ user });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user history for profile page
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
    console.error('Profile history error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;




