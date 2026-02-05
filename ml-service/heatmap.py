import numpy as np
import cv2
import tensorflow as tf
# Use tf.keras for compatibility
from tensorflow import keras
from PIL import Image
import os
import sys

def create_simple_heatmap(image_path, img_array, original_shape):
    """Create a simple heatmap visualization when Grad-CAM fails"""
    try:
        # Create a simple gradient-based heatmap
        script_dir = os.path.dirname(os.path.abspath(__file__))
        backend_dir = os.path.join(script_dir, '..', 'backend')
        heatmap_dir = os.path.join(backend_dir, 'heatmaps')
        os.makedirs(heatmap_dir, exist_ok=True)
        
        # Create a simple center-focused heatmap
        h, w = original_shape[:2]
        y, x = np.ogrid[:h, :w]
        center_y, center_x = h // 2, w // 2
        dist = np.sqrt((x - center_x)**2 + (y - center_y)**2)
        max_dist = np.sqrt(center_x**2 + center_y**2)
        heatmap = 1.0 - (dist / max_dist)
        heatmap = np.maximum(heatmap, 0)
        
        # Apply colormap
        heatmap_resized = np.uint8(255 * heatmap)
        heatmap_colored = cv2.applyColorMap(heatmap_resized, cv2.COLORMAP_JET)
        
        # Overlay on original image
        overlay = cv2.addWeighted(img_array, 0.6, heatmap_colored, 0.4, 0)
        
        # Save
        original_filename = os.path.basename(image_path)
        name, ext = os.path.splitext(original_filename)
        heatmap_filename = f'heatmap_{name}{ext}'
        heatmap_path = os.path.join(heatmap_dir, heatmap_filename)
        
        # Normalize path for cross-platform compatibility
        heatmap_path = os.path.normpath(heatmap_path)
        
        success = cv2.imwrite(heatmap_path, overlay)
        if not success:
            print(f"Warning: Failed to save simple heatmap to {heatmap_path}", file=sys.stderr)
            return image_path
        
        # Verify file was created
        if not os.path.exists(heatmap_path):
            print(f"Warning: Simple heatmap file not found after save: {heatmap_path}", file=sys.stderr)
            return image_path
        
        print(f"Simple heatmap saved to: {heatmap_path}", file=sys.stderr)
        return heatmap_path
    except Exception as e:
        print(f"Error creating simple heatmap: {str(e)}", file=sys.stderr)
        return image_path

def generate_heatmap(model, image_path, prediction_class):
    """Generate Grad-CAM heatmap for the prediction"""
    try:
        # Check if image exists
        if not os.path.exists(image_path):
            print(f"Warning: Image file not found: {image_path}", file=sys.stderr)
            return image_path  # Return original path if heatmap generation fails
        # Load and preprocess image
        img = Image.open(image_path).convert('RGB')
        img_array = np.array(img)
        original_shape = img_array.shape
        
        # Resize for model
        img_resized = img.resize((224, 224))
        img_for_model = np.array(img_resized) / 255.0
        img_for_model = np.expand_dims(img_for_model, axis=0)
        
        # Get the last convolutional layer (handle nested Sequential models)
        def find_conv_layer(model_or_layer):
            """Recursively find convolutional layer in model"""
            # If it's a Sequential or Functional model, check its layers
            if isinstance(model_or_layer, (keras.models.Sequential, keras.models.Model)):
                for layer in reversed(model_or_layer.layers):
                    result = find_conv_layer(layer)
                    if result is not None:
                        return result
            # If it's a layer with sub-layers (like Sequential inside)
            elif hasattr(model_or_layer, 'layers') and len(model_or_layer.layers) > 0:
                for layer in reversed(model_or_layer.layers):
                    result = find_conv_layer(layer)
                    if result is not None:
                        return result
            # Check if this layer itself is a conv layer
            elif 'conv' in model_or_layer.name.lower() or isinstance(model_or_layer, keras.layers.Conv2D):
                return model_or_layer
            # Check if it has multi-dimensional output (could be a feature map)
            elif hasattr(model_or_layer, 'output_shape'):
                try:
                    if len(model_or_layer.output_shape) > 2:
                        return model_or_layer
                except:
                    pass
            return None
        
        print(f"Searching for convolutional layer in model with {len(model.layers)} layers", file=sys.stderr)
        last_conv_layer = find_conv_layer(model)
        
        if last_conv_layer is None:
            # Last resort: use the last layer with multi-dimensional output
            print("No conv layer found, trying last resort...", file=sys.stderr)
            def find_last_3d_layer(model_or_layer):
                if isinstance(model_or_layer, (keras.models.Sequential, keras.models.Model)):
                    for layer in reversed(model_or_layer.layers):
                        result = find_last_3d_layer(layer)
                        if result is not None:
                            return result
                elif hasattr(model_or_layer, 'layers') and len(model_or_layer.layers) > 0:
                    for layer in reversed(model_or_layer.layers):
                        result = find_last_3d_layer(layer)
                        if result is not None:
                            return result
                elif hasattr(model_or_layer, 'output_shape'):
                    try:
                        shape = model_or_layer.output_shape
                        if len(shape) > 2 and any(d > 1 for d in shape[1:-1] if isinstance(d, int)):
                            return model_or_layer
                    except:
                        pass
                return None
            
            last_conv_layer = find_last_3d_layer(model)
        
        if last_conv_layer is None:
            print("Warning: No suitable layer found for heatmap generation", file=sys.stderr)
            return image_path
        
        print(f"Found layer for heatmap: {last_conv_layer.name}, type: {type(last_conv_layer).__name__}", file=sys.stderr)
        
        # Create a model that outputs the last conv layer and the final predictions
        # Need to handle nested Sequential models properly
        try:
            # Get the model input - handle both Sequential and Functional
            model_input = model.input if hasattr(model, 'input') else model.inputs[0]
            
            # Try to create grad model
            grad_model = keras.models.Model(
                inputs=model_input,
                outputs=[last_conv_layer.output, model.output]
            )
            print(f"Created grad model successfully", file=sys.stderr)
        except Exception as e:
            print(f"Error creating grad model: {str(e)}", file=sys.stderr)
            # Try alternative: use intermediate model if layer is nested
            try:
                print("Trying alternative: finding intermediate model...", file=sys.stderr)
                # Find which sub-model contains the layer
                intermediate_model = None
                for layer in model.layers:
                    if isinstance(layer, (keras.models.Sequential, keras.models.Model)):
                        # Check if our target layer is in this sub-model
                        for sub_layer in layer.layers:
                            if sub_layer == last_conv_layer:
                                intermediate_model = layer
                                break
                        if intermediate_model:
                            break
                
                if intermediate_model:
                    print(f"Found intermediate model: {intermediate_model.name}", file=sys.stderr)
                    grad_model = keras.models.Model(
                        inputs=model.input,
                        outputs=[intermediate_model.get_layer(last_conv_layer.name).output, model.output]
                    )
                    print("Alternative grad model created successfully", file=sys.stderr)
                else:
                    raise Exception("Could not find intermediate model")
            except Exception as e2:
                print(f"Alternative grad model creation also failed: {str(e2)}", file=sys.stderr)
                # Last resort: create a simple visualization without Grad-CAM
                print("Using simple visualization instead of Grad-CAM", file=sys.stderr)
                return create_simple_heatmap(image_path, img_array, original_shape)
        
        # Compute gradients
        print("Computing gradients...", file=sys.stderr)
        with tf.GradientTape() as tape:
            conv_outputs, predictions = grad_model(img_for_model)
            class_output = predictions[:, prediction_class]
        
        # Compute gradients of the predicted class with respect to the feature map
        grads = tape.gradient(class_output, conv_outputs)
        
        if grads is None:
            print("Warning: Gradients are None, cannot generate heatmap", file=sys.stderr)
            return image_path
        
        # Global average pooling of gradients
        pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
        
        # Multiply each channel in the feature map array by its importance
        conv_outputs_np = conv_outputs[0].numpy() if hasattr(conv_outputs[0], 'numpy') else conv_outputs[0]
        pooled_grads_np = pooled_grads.numpy() if hasattr(pooled_grads, 'numpy') else pooled_grads
        
        # Handle different tensor shapes
        if len(conv_outputs_np.shape) == 3:
            # 2D feature map
            heatmap = np.zeros(conv_outputs_np.shape[:2])
            for i in range(conv_outputs_np.shape[2]):
                heatmap += conv_outputs_np[:, :, i] * pooled_grads_np[i]
        else:
            # Try matrix multiplication
            try:
                heatmap = conv_outputs_np @ pooled_grads_np[..., np.newaxis]
                heatmap = np.squeeze(heatmap)
            except:
                print("Warning: Could not compute heatmap with matrix multiplication", file=sys.stderr)
                return image_path
        
        # Normalize heatmap
        heatmap = np.maximum(heatmap, 0)
        if np.max(heatmap) > 0:
            heatmap = heatmap / np.max(heatmap)
        else:
            print("Warning: Heatmap is all zeros", file=sys.stderr)
            return image_path
        
        # Resize heatmap to original image size
        heatmap_resized = cv2.resize(heatmap, (original_shape[1], original_shape[0]))
        heatmap_resized = np.uint8(255 * heatmap_resized)
        
        # Apply colormap
        heatmap_colored = cv2.applyColorMap(heatmap_resized, cv2.COLORMAP_JET)
        
        # Overlay heatmap on original image
        overlay = cv2.addWeighted(img_array, 0.6, heatmap_colored, 0.4, 0)
        
        # Save heatmap - use backend/heatmaps directory
        script_dir = os.path.dirname(os.path.abspath(__file__))
        backend_dir = os.path.join(script_dir, '..', 'backend')
        heatmap_dir = os.path.join(backend_dir, 'heatmaps')
        os.makedirs(heatmap_dir, exist_ok=True)
        
        # Get original image filename
        original_filename = os.path.basename(image_path)
        # Remove extension and add heatmap prefix
        name, ext = os.path.splitext(original_filename)
        heatmap_filename = f'heatmap_{name}{ext}'
        heatmap_path = os.path.join(heatmap_dir, heatmap_filename)
        
        # Normalize path for cross-platform compatibility
        heatmap_path = os.path.normpath(heatmap_path)
        
        # Convert BGR to RGB for saving (OpenCV uses BGR, PIL uses RGB)
        # overlay is already in BGR format from cv2.addWeighted
        # cv2.imwrite expects BGR, so we can save directly
        success = cv2.imwrite(heatmap_path, overlay)
        
        if not success:
            print(f"Warning: Failed to save heatmap to {heatmap_path}", file=sys.stderr)
            return image_path
        
        # Verify file was created
        if not os.path.exists(heatmap_path):
            print(f"Warning: Heatmap file not found after save: {heatmap_path}", file=sys.stderr)
            return image_path
        
        print(f"Heatmap saved to: {heatmap_path}", file=sys.stderr)
        return heatmap_path
    except Exception as e:
        print(f"Error generating heatmap: {str(e)}", file=sys.stderr)
        # Return original image path if heatmap generation fails
        return image_path

