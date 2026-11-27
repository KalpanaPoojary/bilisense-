import zipfile
import json
import os
import shutil

def main():
    original_model = "neonatal_jaundice_model.keras"
    temp_dir = "temp_keras_extract"

    print("Starting model patch...")

    # Create a clean temp directory
    if os.path.exists(temp_dir):
        shutil.rmtree(temp_dir)
    os.makedirs(temp_dir)

    try:
        # 1. Unzip original model
        with zipfile.ZipFile(original_model, 'r') as zip_ref:
            zip_ref.extractall(temp_dir)

        # 2. Modify config.json
        config_path = os.path.join(temp_dir, "config.json")
        with open(config_path, "r", encoding="utf-8") as f:
            config = json.load(f)

        # Recursively remove 'quantization_config' key
        removed_count = 0
        def remove_quantization_config(obj):
            nonlocal removed_count
            if isinstance(obj, dict):
                if "quantization_config" in obj:
                    del obj["quantization_config"]
                    removed_count += 1
                for k, v in list(obj.items()):
                    remove_quantization_config(v)
            elif isinstance(obj, list):
                for item in obj:
                    remove_quantization_config(item)

        remove_quantization_config(config)
        print(f"Removed quantization_config from {removed_count} layers/configs.")

        with open(config_path, "w", encoding="utf-8") as f:
            json.dump(config, f)

        # 3. Zip back
        patched_model = "neonatal_jaundice_model_patched.keras"
        with zipfile.ZipFile(patched_model, 'w', zipfile.ZIP_DEFLATED) as zip_ref:
            for root, dirs, files in os.walk(temp_dir):
                for file in files:
                    file_path = os.path.join(root, file)
                    rel_path = os.path.relpath(file_path, temp_dir)
                    zip_ref.write(file_path, rel_path)

        # 4. Overwrite original model with patched one
        shutil.copy(patched_model, original_model)
        os.remove(patched_model)
        print("Patched model written successfully!")

    except Exception as e:
        print(f"Error during patching: {e}")

    finally:
        if os.path.exists(temp_dir):
            shutil.rmtree(temp_dir)

if __name__ == "__main__":
    main()
