import requests
import uuid
import sys

SERVER_URL = "http://127.0.0.1:5000"

def test_auth_apis():
    print("Checking backend server health...")
    try:
        r = requests.get(f"{SERVER_URL}/health")
        if r.status_code == 200:
            print("[SUCCESS] ")
        else:
            print(f"[FAIL] Server returned status code {r.status_code}")
            return False
    except Exception as e:
        print("[FAIL] Could not connect to Flask server. Please make sure server.py is running on port 5000.")
        print("Details:", e)
        return False

    # Generate a unique username for testing
    unique_id = str(uuid.uuid4())[:8]
    test_user = {
        "name": "Dr. Test User",
        "username": f"testuser_{unique_id}@hospital.org",
        "password": "securepassword123"
    }
    
    print(f"\n--- Starting Authentication Tests with user: {test_user['username']} ---")

    # 1. Test registration with short password (should fail)
    print("\n1. Testing registration with short password...")
    payload_short_pass = test_user.copy()
    payload_short_pass["password"] = "123"
    try:
        res = requests.post(f"{SERVER_URL}/api/register", json=payload_short_pass)
        if res.status_code == 400:
            print("[SUCCESS] Server correctly rejected short password (400). Response:", res.json())
        else:
            print(f"[FAIL] Server returned status code {res.status_code} (expected 400)")
    except Exception as e:
        print("[FAIL] Request error:", e)

    # 2. Test valid registration (should succeed)
    print("\n2. Testing valid registration...")
    try:
        res = requests.post(f"{SERVER_URL}/api/register", json=test_user)
        if res.status_code == 201:
            print("[SUCCESS] User registered successfully (201). Response:", res.json())
        else:
            print(f"[FAIL] Server returned status code {res.status_code} (expected 201)")
            return False
    except Exception as e:
        print("[FAIL] Request error:", e)
        return False

    # 3. Test duplicate registration (should fail)
    print("\n3. Testing duplicate registration...")
    try:
        res = requests.post(f"{SERVER_URL}/api/register", json=test_user)
        if res.status_code == 409:
            print("[SUCCESS] Server correctly rejected duplicate username (409). Response:", res.json())
        else:
            print(f"[FAIL] Server returned status code {res.status_code} (expected 409)")
    except Exception as e:
        print("[FAIL] Request error:", e)

    # 4. Test valid login (should succeed)
    print("\n4. Testing valid login...")
    login_payload = {
        "username": test_user["username"],
        "password": test_user["password"]
    }
    try:
        res = requests.post(f"{SERVER_URL}/api/login", json=login_payload)
        if res.status_code == 200:
            data = res.json()
            if data.get("success") and "token" in data and "user" in data:
                print("[SUCCESS] User logged in successfully (200).")
                print("Response details:", data)
            else:
                print("[FAIL] Response structure is invalid:", data)
        else:
            print(f"[FAIL] Server returned status code {res.status_code} (expected 200)")
            return False
    except Exception as e:
        print("[FAIL] Request error:", e)
        return False

    # 5. Test login with wrong password (should fail)
    print("\n5. Testing login with wrong password...")
    wrong_pass_payload = {
        "username": test_user["username"],
        "password": "incorrect_password"
    }
    try:
        res = requests.post(f"{SERVER_URL}/api/login", json=wrong_pass_payload)
        if res.status_code == 401:
            print("[SUCCESS] Server correctly rejected login with wrong password (401). Response:", res.json())
        else:
            print(f"[FAIL] Server returned status code {res.status_code} (expected 401)")
    except Exception as e:
        print("[FAIL] Request error:", e)

    # 6. Test login with non-existent username (should fail)
    print("\n6. Testing login with non-existent username...")
    fake_user_payload = {
        "username": "does_not_exist@hospital.org",
        "password": "somepassword"
    }
    try:
        res = requests.post(f"{SERVER_URL}/api/login", json=fake_user_payload)
        if res.status_code == 401:
            print("[SUCCESS] Server correctly rejected non-existent username (401). Response:", res.json())
        else:
            print(f"[FAIL] Server returned status code {res.status_code} (expected 401)")
    except Exception as e:
        print("[FAIL] Request error:", e)

    # 7. Test password reset for existing username (should succeed)
    print("\n7. Testing password reset for existing username...")
    new_password = "newsecurepassword123"
    reset_payload = {
        "name": test_user["name"],
        "username": test_user["username"],
        "newpassword": new_password,
        "confirm_password": new_password
    }
    try:
        res = requests.post(f"{SERVER_URL}/api/reset-password", json=reset_payload)
        if res.status_code == 200:
            print("[SUCCESS] Password reset succeeded (200). Response:", res.json())
            
            # Let's also verify that we can login with the new password now!
            print("Verifying login with new password...")
            login_payload_new = {
                "username": test_user["username"],
                "password": new_password
            }
            login_res = requests.post(f"{SERVER_URL}/api/login", json=login_payload_new)
            if login_res.status_code == 200:
                print("[SUCCESS] Login with new password succeeded!")
            else:
                print(f"[FAIL] Login with new password failed with status {login_res.status_code}")
                return False
        else:
            print(f"[FAIL] Server returned status code {res.status_code} (expected 200)")
            return False
    except Exception as e:
        print("[FAIL] Request error:", e)
        return False

    # 8. Test password reset for non-existent username (should fail)
    print("\n8. Testing password reset for non-existent username...")
    reset_payload_fail = {
        "name": test_user["name"],
        "username": "does_not_exist@hospital.org",
        "newpassword": new_password,
        "confirm_password": new_password
    }
    try:
        res = requests.post(f"{SERVER_URL}/api/reset-password", json=reset_payload_fail)
        if res.status_code in [400, 404]:
            print(f"[SUCCESS] Server correctly rejected non-existent username for reset (status {res.status_code}). Response:", res.json())
        else:
            print(f"[FAIL] Server returned status code {res.status_code} (expected 400/404)")
    except Exception as e:
        print("[FAIL] Request error:", e)

    print("\n--- All Authentication API Tests Completed ---")
    return True

if __name__ == "__main__":
    success = test_auth_apis()
    sys.exit(0 if success else 1)
