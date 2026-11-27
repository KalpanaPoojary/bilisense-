import os
import sys
import numpy as np
import cv2
import tensorflow as tf
import sqlite3
from flask import Flask, request, jsonify
from flask_cors import CORS


app = Flask(__name__, static_folder='.', static_url_path='')
CORS(app)  # Enable CORS for all routes so our local frontend can connect

MODEL_PATH = "neonatal_jaundice_model.keras"
model = None

# Scaler stats from the training dataset
DEMO_MEANS = np.array([6.594899, 3158.778523, 38.293960])  # age(day), weight(g), gestational_age(weeks)
DEMO_STDS = np.array([5.695200, 529.785050, 1.807005])
DEMO_MEDIANS = {
    'age': 5.0,
    'weight': 3180.0,
    'gestational_age': 39.0
}

def load_model():
    global model
    try:
        print(f"Loading Keras model from {MODEL_PATH}...")
        model = tf.keras.models.load_model(MODEL_PATH)
        print("Model loaded successfully!")
    except Exception as e:
        print(f"CRITICAL: Error loading model: {e}")
        sys.exit(1)

# Load model on startup
load_model()

# Database Setup
DB_PATH = "auth.db"

def init_db():
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        conn.commit()
        conn.close()
        print("Database initialized successfully!")
    except Exception as e:
        print(f"CRITICAL: Error initializing database: {e}")
        sys.exit(1)

# Initialize database
init_db()

@app.route('/')
def index():
    return app.send_static_file('index.html')

@app.route('/api/register', methods=['POST'])
def register():
    data = request.get_json()
    if not data:
        return jsonify({'success': False, 'error': 'Invalid request body'}), 400
    
    name = data.get('name', '').strip()
    username = data.get('username', '').strip().lower()
    password = data.get('password', '')

    if not name or not username or not password:
        return jsonify({'success': False, 'error': 'All fields are required'}), 400

    if len(password) < 6:
        return jsonify({'success': False, 'error': 'Password must be at least 6 characters long'}), 400

    from werkzeug.security import generate_password_hash
    password_hash = generate_password_hash(password)

    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO users (name, username, password_hash) VALUES (?, ?, ?)",
            (name, username, password_hash)
        )
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'message': 'Registration successful!'}), 201
    except sqlite3.IntegrityError:
        return jsonify({'success': False, 'error': 'Username or Email already registered'}), 409
    except Exception as e:
        return jsonify({'success': False, 'error': f'Database error: {str(e)}'}), 500

@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json()
    if not data:
        return jsonify({'success': False, 'error': 'Invalid request body'}), 400

    username = data.get('username', '').strip().lower()
    password = data.get('password', '')

    if not username or not password:
        return jsonify({'success': False, 'error': 'Username/Email and password are required'}), 400

    from werkzeug.security import check_password_hash
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("SELECT name, username, password_hash FROM users WHERE username = ?", (username,))
        row = cursor.fetchone()
        conn.close()

        if row is None:
            return jsonify({'success': False, 'error': 'Invalid username or password'}), 401

        name, db_username, db_password_hash = row
        if not check_password_hash(db_password_hash, password):
            return jsonify({'success': False, 'error': 'Invalid username or password'}), 401

        import uuid
        token = str(uuid.uuid4())

        return jsonify({
            'success': True,
            'message': 'Login successful!',
            'token': token,
            'user': {
                'name': name,
                'username': db_username
            }
        }), 200
    except Exception as e:
        return jsonify({'success': False, 'error': f'Database error: {str(e)}'}), 500


@app.route('/api/reset-password', methods=['POST'])
def reset_password():
    data = request.get_json()
    if not data:
        return jsonify({'success': False, 'error': 'Invalid request body'}), 400

    name = data.get('name', '').strip()
    username = data.get('username', '').strip().lower()
    newpassword = data.get('newpassword', '')
    confirm_password = data.get('confirm_password', '')

    if not name or not username or not newpassword or not confirm_password:
        return jsonify({'success': False, 'error': 'All fields are required'}), 400

    if len(newpassword) < 6:
        return jsonify({'success': False, 'error': 'Password must be at least 6 characters long'}), 400

    if newpassword != confirm_password:
        return jsonify({'success': False, 'error': 'Passwords do not match'}), 400

    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("SELECT name FROM users WHERE username = ?", (username,))
        row = cursor.fetchone()

        if row is None:
            conn.close()
            return jsonify({'success': False, 'error': 'Username or Email not found'}), 404

        db_name = row[0]
        if db_name.strip().lower() != name.lower():
            conn.close()
            return jsonify({'success': False, 'error': 'Incorrect Name for this Username/Email'}), 400

        from werkzeug.security import generate_password_hash
        password_hash = generate_password_hash(newpassword)

        cursor.execute("UPDATE users SET password_hash = ? WHERE username = ?", (password_hash, username))
        conn.commit()
        conn.close()

        return jsonify({'success': True, 'message': 'Password has been reset successfully!'}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': f'Database error: {str(e)}'}), 500



@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'healthy',
        'model_loaded': model is not None
    })

@app.route('/predict', methods=['POST'])
def predict():
    if model is None:
        return jsonify({'success': False, 'error': 'Model not loaded'}), 500

    # 1. Parse Image File
    if 'image' not in request.files:
        return jsonify({'success': False, 'error': 'No image file uploaded'}), 400
    
    file = request.files['image']
    if file.filename == '':
        return jsonify({'success': False, 'error': 'Empty image filename'}), 400

    try:
        # Read file bytes and decode directly to BGR using OpenCV
        file_bytes = np.frombuffer(file.read(), np.uint8)
        img = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
        if img is None:
            return jsonify({'success': False, 'error': 'Failed to decode image file'}), 400

        # Resize to (224, 224, 3) to match model's expected shape
        img = cv2.resize(img, (224, 224))
        # Scale to 0-1
        img = img / 255.0
        # Expand dims for batch size 1 -> shape (1, 224, 224, 3)
        img_input = np.expand_dims(img, axis=0)

    except Exception as e:
        return jsonify({'success': False, 'error': f'Image preprocessing error: {str(e)}'}), 400

    # 2. Parse Demographic Inputs
    try:
        # Fetch fields and cast, using medians as fallbacks
        try:
            age = float(request.form.get('age', DEMO_MEDIANS['age']))
        except (ValueError, TypeError):
            age = DEMO_MEDIANS['age']

        try:
            # Convert weight from kg to grams
            weight_kg = float(request.form.get('weight', DEMO_MEDIANS['weight'] / 1000.0))
            weight_g = weight_kg * 1000.0
        except (ValueError, TypeError):
            weight_g = DEMO_MEDIANS['weight']

        try:
            gestational_age = float(request.form.get('gestational_age', DEMO_MEDIANS['gestational_age']))
        except (ValueError, TypeError):
            gestational_age = DEMO_MEDIANS['gestational_age']

        # Construct demographic feature vector
        demo_raw = np.array([age, weight_g, gestational_age])
        
        # Standard scale using the exact parameters used during training
        demo_scaled = (demo_raw - DEMO_MEANS) / DEMO_STDS
        # Expand dims for batch size 1 -> shape (1, 3)
        demo_input = np.expand_dims(demo_scaled, axis=0)

    except Exception as e:
        return jsonify({'success': False, 'error': f'Demographic parameter error: {str(e)}'}), 400

    # 3. Model Inference
    try:
        # Run prediction on both branches: image branch and demographic branch
        prediction = model.predict([img_input, demo_input])
        prob = float(prediction[0][0])
        
        # Return result back to client
        return jsonify({
            'success': True,
            'probability': prob,
            'clinical_risk_index': float((demo_scaled + 2).mean() / 3),  # scaled metric representation
            'spectral_yellowness': float(img[:, :, 2].mean() * 10.0)    # derived yellowness representation
        })
    except Exception as e:
        return jsonify({'success': False, 'error': f'Model inference error: {str(e)}'}), 500

if __name__ == '__main__':
    # Start the Flask app locally on port 5000
    app.run(host='127.0.0.1', port=5000, debug=False)
