import zipfile
import json

archive = "neonatal_jaundice_model.keras"
with zipfile.ZipFile(archive, 'r') as zip_ref:
    print("Files in zip:")
    zip_ref.printdir()
    
    # Read config.json if it exists
    if "config.json" in zip_ref.namelist():
        config_content = zip_ref.read("config.json").decode('utf-8')
        config = json.loads(config_content)
        print("Loaded config.json successfully!")
        # Let's write config to a file so we can inspect it easily
        with open("model_config_raw.json", "w") as f:
            json.dump(config, f, indent=2)
        print("Wrote model_config_raw.json for inspection.")
