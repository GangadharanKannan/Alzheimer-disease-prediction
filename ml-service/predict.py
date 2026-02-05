import sys
import json
import numpy as np
import tensorflow as tf
# Use tf.keras instead of standalone keras for better compatibility with older models
from tensorflow import keras
from PIL import Image
import os
from brain_age import calculate_brain_age
from heatmap import generate_heatmap

# Set TensorFlow to use legacy behavior for compatibility
tf.config.experimental.enable_op_determinism()

# Load model
MODEL_PATH = os.path.join(os.path.dirname(__file__), 'keras_model.h5')
LABELS_PATH = os.path.join(os.path.dirname(__file__), 'labels.txt')

# Load labels
def load_labels():
    labels = {}
    with open(LABELS_PATH, 'r') as f:
        for line in f:
            if line.strip():
                parts = line.strip().split(' ', 1)
                if len(parts) == 2:
                    labels[int(parts[0])] = parts[1]
    return labels

def preprocess_image(image_path):
    """Preprocess image for model prediction"""
    img = Image.open(image_path).convert('RGB')
    img = img.resize((224, 224))
    img_array = np.array(img) / 255.0
    img_array = np.expand_dims(img_array, axis=0)
    return img_array

def predict(image_path, user_age):
    """Make prediction on MRI image"""
    try:
        # Verify files exist
        if not os.path.exists(image_path):
            raise FileNotFoundError(f"Image file not found: {image_path}")
        
        if not os.path.exists(MODEL_PATH):
            raise FileNotFoundError(f"Model file not found: {MODEL_PATH}")
        
        if not os.path.exists(LABELS_PATH):
            raise FileNotFoundError(f"Labels file not found: {LABELS_PATH}")
        
        # Load model - try multiple methods for compatibility
        print(f"Loading model from: {MODEL_PATH}", file=sys.stderr)
        print(f"Model path exists: {os.path.exists(MODEL_PATH)}", file=sys.stderr)
        
        try:
            # Try standard load first
            model = tf.keras.models.load_model(MODEL_PATH, compile=False)
            print("Model loaded successfully (standard load)", file=sys.stderr)
        except Exception as e:
            print(f"Standard load failed: {str(e)}", file=sys.stderr)
            # Try with safe_mode=False
            try:
                model = tf.keras.models.load_model(MODEL_PATH, compile=False, safe_mode=False)
                print("Model loaded successfully (safe_mode=False)", file=sys.stderr)
            except Exception as e2:
                print(f"Safe mode load failed: {str(e2)}", file=sys.stderr)
                raise
        
        # Load labels
        labels = load_labels()
        
        # Preprocess image
        img_array = preprocess_image(image_path)
        
        # Make prediction
        print("Making prediction...", file=sys.stderr)
        predictions = model.predict(img_array, verbose=0)
        prediction_class = int(np.argmax(predictions[0]))
        confidence = float(predictions[0][prediction_class])
        print(f"Prediction: class={prediction_class}, confidence={confidence}", file=sys.stderr)
        
        # Get prediction label
        prediction_label = labels.get(prediction_class, 'Unknown')
        
        # Calculate brain age
        brain_age = calculate_brain_age(user_age, prediction_class)
        
        # Generate heatmap (wrap in try-except to not fail if heatmap generation fails)
        heatmap_path = image_path  # Default to original image path
        try:
            print("Generating heatmap...", file=sys.stderr)
            heatmap_path = generate_heatmap(model, image_path, prediction_class)
            if heatmap_path == image_path:
                print("Warning: Heatmap generation returned original image path", file=sys.stderr)
            else:
                print(f"Heatmap generated successfully: {heatmap_path}", file=sys.stderr)
        except Exception as heatmap_error:
            import traceback
            error_trace = traceback.format_exc()
            print(f"Warning: Heatmap generation failed: {str(heatmap_error)}", file=sys.stderr)
            print(f"Heatmap error traceback: {error_trace}", file=sys.stderr)
            heatmap_path = image_path  # Fallback to original image path
        
        result = {
            'prediction_class': prediction_class,
            'prediction_label': prediction_label,
            'confidence': confidence,
            'brain_age': brain_age,
            'heatmap_path': heatmap_path
        }
        print("Prediction completed successfully", file=sys.stderr)
        return result
    except Exception as e:
        import traceback
        error_trace = traceback.format_exc()
        print(f"Error in prediction: {str(e)}", file=sys.stderr)
        print(f"Traceback: {error_trace}", file=sys.stderr)
        raise

if __name__ == '__main__':
    if len(sys.argv) < 2:
        print(json.dumps({'error': 'Image path required'}), file=sys.stderr)
        sys.exit(1)
    
    image_path = sys.argv[1]
    user_age = int(sys.argv[2]) if len(sys.argv) > 2 else 50  # Default age if not provided
    
    try:
        result = predict(image_path, user_age)
        print(json.dumps(result))
        sys.stdout.flush()  # Ensure output is flushed
    except Exception as e:
        import traceback
        error_msg = traceback.format_exc()
        print(json.dumps({'error': str(e), 'traceback': error_msg}), file=sys.stderr)
        sys.stderr.flush()
        sys.exit(1)

