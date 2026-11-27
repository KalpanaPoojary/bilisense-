import time
import requests
import numpy as np
import cv2

SERVER_URL = "http://127.0.0.1:5000"

def test_server():
    print("Checking backend server health...")
    try:
        r = requests.get(f"{SERVER_URL}/health")
        if r.status_code == 200:
            print("Server response:", r.json())
        else:
            print("Server is unhealthy:", r.text)
            return False
    except Exception as e:
        print("Could not connect to Flask server. Please make sure server.py is running on port 5000.")
        print("Details:", e)
        return False

    print("\nGenerating dummy test image...")
    img = np.zeros((224, 224, 3), dtype=np.uint8)
    # Give it a yellowish color (high red and green)
    img[:, :, 2] = 200  # Red
    img[:, :, 1] = 180  # Green
    img[:, :, 0] = 50   # Blue
    
    img_name = "test_baby_skin.png"
    cv2.imwrite(img_name, img)
    print(f"Saved dummy image: {img_name}")

    print("\nSending prediction request...")
    files = {
        'image': open(img_name, 'rb')
    }
    data = {
        'age': 4,              # 4 days
        'weight': 3.1,         # 3.1 kg
        'gestational_age': 38.5 # 38.5 weeks
    }

    try:
        t0 = time.time()
        res = requests.post(f"{SERVER_URL}/predict", files=files, data=data)
        elapsed = time.time() - t0
        print(f"Status Code: {res.status_code}")
        print(f"Response JSON: {res.json()}")
        print(f"Time Taken: {elapsed:.2f} seconds")
    except Exception as e:
        print("Prediction request failed:", e)

if __name__ == "__main__":
    test_server()
