# Alzheimer Disease Prediction System

A full-stack web application for predicting Alzheimer's disease stages from MRI scans using AI/ML.

## Features

- **User Authentication**: Sign up and login with email, password, name, and age
- **MRI Scan Upload**: Upload MRI scan images for prediction
- **AI Prediction**: Get Alzheimer's disease stage prediction with confidence scores
- **Heatmap Visualization**: View Grad-CAM heatmaps showing areas of interest
- **Brain Age Calculation**: Calculate estimated brain age based on AD stage
- **PDF Reports**: Download medical-style PDF reports with predictions
- **Prediction History**: View past predictions with interactive charts
- **AI Consultation**: Chat with AI for neurological health questions
- **Profile Management**: View profile information and prediction history

## Technology Stack

### Frontend
- React 18
- Vite
- Tailwind CSS
- React Router
- Chart.js
- Axios

### Backend
- Node.js
- Express.js
- PostgreSQL (NeonDB)
- JWT Authentication
- Multer (file uploads)
- PDFKit (PDF generation)

### ML Service
- Python
- TensorFlow/Keras
- OpenCV
- Grad-CAM (heatmap generation)
- PIL/Pillow

## Prerequisites

- Node.js (v18 or higher)
- Python (v3.8 or higher)
- PostgreSQL database (NeonDB)
- npm or yarn

The frontend will be available at `http://localhost:5173`

## Project Structure

```
AlzheimerDiseasePrediction/
├── backend/                 # Node.js + Express backend
│   ├── config/             # Database configuration
│   ├── middleware/         # Authentication middleware
│   ├── models/             # Database models
│   ├── routes/             # API routes
│   ├── services/           # Business logic services
│   ├── uploads/            # Uploaded MRI images
│   ├── heatmaps/           # Generated heatmaps
│   └── server.js           # Express server
├── frontend/               # React + Vite frontend
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── pages/         # Page components
│   │   ├── context/       # React context
│   │   ├── services/      # API services
│   │   └── App.jsx        # Main app component
│   └── package.json
├── ml-service/            # Python ML service
│   ├── predict.py         # Prediction logic
│   ├── heatmap.py         # Grad-CAM heatmap generation
│   ├── brain_age.py       # Brain age calculation
│   ├── keras_model.h5     # Trained model
│   ├── labels.txt         # Model labels
│   └── requirements.txt   # Python dependencies
├── database/              # Database schema
│   └── schema.sql
└── README.md
```

## API Endpoints

### Authentication
- `POST /api/auth/signup` - User registration
- `POST /api/auth/login` - User login

### Predictions
- `POST /api/predictions/upload` - Upload MRI scan and get prediction
- `GET /api/predictions/history` - Get prediction history
- `GET /api/predictions/report/:predictionId` - Download PDF report

### Profile
- `GET /api/profile` - Get user profile
- `GET /api/profile/history` - Get user prediction history

## Usage

1. **Sign Up**: Create a new account with name, email, password, and age
2. **Login**: Sign in with your credentials
3. **Upload MRI**: Go to the Prediction page and upload an MRI scan image
4. **View Results**: See the prediction results, confidence score, brain age, and heatmap
5. **Download Report**: Download a PDF report with all prediction details
6. **View History**: Check your prediction history on the History page
7. **AI Consultation**: Use the chat widget at the bottom right for neurological questions

## Model Information

The model expects MRI scan images and predicts one of four classes:
- 0: Non Demented
- 1: Very Mild Demented
- 2: Mild Demented
- 3: Moderate Demented

## Brain Age Calculation

Brain age is calculated based on the AD stage:
- Non Demented: age ± 2 years
- Very Mild Demented: age + 3-5 years
- Mild Demented: age + 6-10 years
- Moderate Demented: age + 11-15 years

## License

This project is for educational purposes only. Always consult with healthcare professionals for medical advice.

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.




