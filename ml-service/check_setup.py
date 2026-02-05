#!/usr/bin/env python
"""Check if ML service setup is correct"""
import sys
import os

print("Checking ML Service Setup...")
print("=" * 50)

# Check Python version
print(f"Python version: {sys.version}")

# Check required files
required_files = ['keras_model.h5', 'labels.txt', 'predict.py', 'brain_age.py', 'heatmap.py']
print("\nChecking required files:")
for file in required_files:
    file_path = os.path.join(os.path.dirname(__file__), file)
    exists = os.path.exists(file_path)
    status = "[OK]" if exists else "[X]"
    print(f"  {status} {file}: {'Found' if exists else 'NOT FOUND'}")

# Check dependencies
print("\nChecking Python dependencies:")
dependencies = {
    'tensorflow': 'TensorFlow',
    'keras': 'Keras',
    'numpy': 'NumPy',
    'PIL': 'Pillow',
    'cv2': 'OpenCV',
}

for module, name in dependencies.items():
    try:
        if module == 'PIL':
            import PIL
            version = PIL.__version__
        elif module == 'cv2':
            import cv2
            version = cv2.__version__
        else:
            mod = __import__(module)
            version = mod.__version__
        print(f"  [OK] {name}: {version}")
    except ImportError:
        print(f"  [X] {name}: NOT INSTALLED")

# Check model file
print("\nChecking model file:")
model_path = os.path.join(os.path.dirname(__file__), 'keras_model.h5')
if os.path.exists(model_path):
    size = os.path.getsize(model_path) / (1024 * 1024)  # MB
    print(f"  [OK] Model file exists: {size:.2f} MB")
    
    # Try to load model
    try:
        from tensorflow import keras
        print("  Attempting to load model...")
        model = keras.models.load_model(model_path, compile=False)
        print(f"  [OK] Model loaded successfully!")
        print(f"  [OK] Model input shape: {model.input_shape}")
        print(f"  [OK] Model output shape: {model.output_shape}")
    except Exception as e:
        print(f"  [X] Error loading model: {str(e)}")
else:
    print("  [X] Model file not found")

# Check labels file
print("\nChecking labels file:")
labels_path = os.path.join(os.path.dirname(__file__), 'labels.txt')
if os.path.exists(labels_path):
    with open(labels_path, 'r') as f:
        lines = f.readlines()
    print(f"  [OK] Labels file exists: {len(lines)} labels")
    for line in lines:
        if line.strip():
            print(f"    - {line.strip()}")
else:
    print("  [X] Labels file not found")

print("\n" + "=" * 50)
print("Setup check complete!")

