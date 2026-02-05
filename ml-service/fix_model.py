"""Fix model file to be compatible with newer Keras versions"""
import h5py
import numpy as np
import json
import sys

def fix_model_file(model_path):
    """Remove incompatible 'groups' parameter from DepthwiseConv2D layers"""
    print(f"Fixing model file: {model_path}")
    
    try:
        # Open the model file
        with h5py.File(model_path, 'r+') as f:
            # Navigate to model structure
            if 'model_weights' in f.keys():
                print("Found model_weights")
            
            # Try to fix the model config
            if 'model_config' in f.attrs:
                config_str = f.attrs['model_config']
                config = json.loads(config_str)
                print("Found model config")
                
                # Recursively remove 'groups' from DepthwiseConv2D configs
                def remove_groups(obj):
                    if isinstance(obj, dict):
                        if 'class_name' in obj and obj['class_name'] == 'DepthwiseConv2D':
                            if 'config' in obj and 'groups' in obj['config']:
                                print(f"Removing 'groups' parameter from {obj.get('name', 'unknown')}")
                                del obj['config']['groups']
                        
                        # Recursively process nested dictionaries and lists
                        for key, value in obj.items():
                            remove_groups(value)
                    elif isinstance(obj, list):
                        for item in obj:
                            remove_groups(item)
                
                remove_groups(config)
                
                # Write back the fixed config
                f.attrs['model_config'] = json.dumps(config).encode('utf-8')
                print("Model config fixed!")
            
            # Also try to fix layer configs
            def fix_layer_group(f, path=''):
                if isinstance(f, h5py.Group):
                    for key in f.keys():
                        new_path = f"{path}/{key}" if path else key
                        if 'config' in f[key].attrs:
                            try:
                                config_str = f[key].attrs['config']
                                config = json.loads(config_str)
                                if 'groups' in config:
                                    print(f"Removing 'groups' from layer config: {new_path}")
                                    del config['groups']
                                    f[key].attrs['config'] = json.dumps(config).encode('utf-8')
                            except:
                                pass
                        fix_layer_group(f[key], new_path)
            
            if 'model_weights' in f:
                fix_layer_group(f['model_weights'])
        
        print("Model file fixed successfully!")
        return True
    except Exception as e:
        print(f"Error fixing model: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == '__main__':
    import os
    model_path = os.path.join(os.path.dirname(__file__), 'keras_model.h5')
    if os.path.exists(model_path):
        # Create backup
        backup_path = model_path + '.backup'
        if not os.path.exists(backup_path):
            import shutil
            shutil.copy2(model_path, backup_path)
            print(f"Created backup: {backup_path}")
        
        if fix_model_file(model_path):
            print("Model fixed! You can now try loading it.")
        else:
            print("Failed to fix model. Restoring backup...")
            if os.path.exists(backup_path):
                shutil.copy2(backup_path, model_path)
    else:
        print(f"Model file not found: {model_path}")




