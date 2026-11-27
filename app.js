/* BiliSense AI - Application Logic and Interactive Charting */

// Global State Management
const appState = {
  activeView: 'diagnostic-view',
  selectedImage: null,
  selectedImageFile: null,
  yellownessScore: 0.0,
  isAuthenticated: false,
  currentUser: null,
  // Dictionary of confusion matrices at threshold 0.65
  confusionMatrices: {
    train: { tn: 738, fp: 60, fn: 245, tp: 521, precision: '89.67%', recall: '68.02%', acc: '80.50%' },
    val: { tn: 100, fp: 13, fn: 38, tp: 70, precision: '84.34%', recall: '64.81%', acc: '76.92%' },
    test: { tn: 203, fp: 26, fn: 83, tp: 138, precision: '84.15%', recall: '62.44%', acc: '75.78%' }
  }
};


const SERVER_URL = 'http://127.0.0.1:5000';

document.addEventListener('DOMContentLoaded', () => {
  initAuthHandlers();
  initNavigation();
  initUploadHandlers();
  initDiagnosticForm();
});

// --- AUTHENTICATION INTERACTION LOGIC ---
function initAuthHandlers() {
  const authContainer = document.getElementById('auth-container');
  const appContainer = document.getElementById('app-container');
  
  const loginCard = document.getElementById('login-card');
  const signupCard = document.getElementById('signup-card');
  const resetCard = document.getElementById('reset-card');
  
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  const resetForm = document.getElementById('reset-form');
  
  const goToSignup = document.getElementById('go-to-signup');
  const goToLogin = document.getElementById('go-to-login');
  const forgotPasswordBtn = document.getElementById('forgot-password-btn');
  const goToLoginFromReset = document.getElementById('go-to-login-from-reset');
  
  const loginErrorMsg = document.getElementById('login-error-msg');
  const signupErrorMsg = document.getElementById('signup-error-msg');
  const signupSuccessMsg = document.getElementById('signup-success-msg');
  const resetErrorMsg = document.getElementById('reset-error-msg');
  const resetSuccessMsg = document.getElementById('reset-success-msg');
  
  const loginSpinner = document.getElementById('login-spinner');
  const signupSpinner = document.getElementById('signup-spinner');
  const resetSpinner = document.getElementById('reset-spinner');
  
  const btnLoginSubmit = document.getElementById('btn-login-submit');
  const btnSignupSubmit = document.getElementById('btn-signup-submit');
  const btnResetSubmit = document.getElementById('btn-reset-submit');
  
  const btnLogout = document.getElementById('btn-logout');
  const userProfileBadge = document.getElementById('user-profile-badge');
  const userDisplayName = document.getElementById('user-display-name');
  const userDisplayUsername = document.getElementById('user-display-username');
  const userAvatarInitials = document.getElementById('user-avatar-initials');
  
  // Toggling between login and signup cards
  goToSignup.addEventListener('click', (e) => {
    e.preventDefault();
    loginCard.style.display = 'none';
    signupCard.style.display = 'block';
    resetCard.style.display = 'none';
    loginErrorMsg.style.display = 'none';
    signupErrorMsg.style.display = 'none';
    signupSuccessMsg.style.display = 'none';
    resetErrorMsg.style.display = 'none';
    resetSuccessMsg.style.display = 'none';
    signupForm.reset();
  });
  
  goToLogin.addEventListener('click', (e) => {
    e.preventDefault();
    signupCard.style.display = 'none';
    loginCard.style.display = 'block';
    resetCard.style.display = 'none';
    loginErrorMsg.style.display = 'none';
    signupErrorMsg.style.display = 'none';
    signupSuccessMsg.style.display = 'none';
    resetErrorMsg.style.display = 'none';
    resetSuccessMsg.style.display = 'none';
    loginForm.reset();
  });
  
  // Forgot Password transitions
  forgotPasswordBtn.addEventListener('click', (e) => {
    e.preventDefault();
    loginCard.style.display = 'none';
    resetCard.style.display = 'block';
    signupCard.style.display = 'none';
    loginErrorMsg.style.display = 'none';
    resetErrorMsg.style.display = 'none';
    resetSuccessMsg.style.display = 'none';
    resetForm.reset();
  });
  
  goToLoginFromReset.addEventListener('click', (e) => {
    e.preventDefault();
    resetCard.style.display = 'none';
    loginCard.style.display = 'block';
    signupCard.style.display = 'none';
    loginErrorMsg.style.display = 'none';
    resetErrorMsg.style.display = 'none';
    resetSuccessMsg.style.display = 'none';
    loginForm.reset();
  });
  
  // Handle registration submission
  signupForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const name = document.getElementById('signup-name').value.trim();
    const username = document.getElementById('signup-username').value.trim();
    const password = document.getElementById('signup-password').value;
    const confirmPassword = document.getElementById('signup-confirm-password').value;
    
    signupErrorMsg.style.display = 'none';
    signupSuccessMsg.style.display = 'none';
    
    if (password.length < 6) {
      showAuthError(signupErrorMsg, 'Password must be at least 6 characters long.');
      return;
    }
    
    if (password !== confirmPassword) {
      showAuthError(signupErrorMsg, 'Passwords do not match.');
      return;
    }
    
    btnSignupSubmit.disabled = true;
    signupSpinner.style.display = 'inline-block';
    
    fetch(`${SERVER_URL}/api/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ name, username, password })
    })
    .then(response => response.json().then(data => ({ status: response.status, body: data })))
    .then(({ status, body }) => {
      btnSignupSubmit.disabled = false;
      signupSpinner.style.display = 'none';
      
      if (status === 201 && body.success) {
        signupSuccessMsg.textContent = 'Account created successfully! Redirecting to login...';
        signupSuccessMsg.style.display = 'block';
        signupForm.reset();
        
        setTimeout(() => {
          signupCard.style.display = 'none';
          loginCard.style.display = 'block';
          document.getElementById('login-username').value = username;
          signupSuccessMsg.style.display = 'none';
        }, 1500);
      } else {
        showAuthError(signupErrorMsg, body.error || 'Registration failed.');
      }
    })
    .catch(err => {
      btnSignupSubmit.disabled = false;
      signupSpinner.style.display = 'none';
      showAuthError(signupErrorMsg, 'Connection failed. Please verify BiliSense server is running.');
      console.error('Registration API error:', err);
    });
  });
  
  // Handle login submission
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    const rememberMe = document.getElementById('login-remember').checked;
    
    loginErrorMsg.style.display = 'none';
    
    btnLoginSubmit.disabled = true;
    loginSpinner.style.display = 'inline-block';
    
    fetch(`${SERVER_URL}/api/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ username, password })
    })
    .then(response => response.json().then(data => ({ status: response.status, body: data })))
    .then(({ status, body }) => {
      btnLoginSubmit.disabled = false;
      loginSpinner.style.display = 'none';
      
      if (status === 200 && body.success) {
        const sessionData = {
          token: body.token,
          user: body.user,
          remember: rememberMe
        };
        
        if (rememberMe) {
          localStorage.setItem('bilisense_auth_session', JSON.stringify(sessionData));
        } else {
          sessionStorage.setItem('bilisense_auth_session', JSON.stringify(sessionData));
        }
        
        loginUser(body.user);
      } else {
        showAuthError(loginErrorMsg, body.error || 'Invalid credentials.');
      }
    })
    .catch(err => {
      btnLoginSubmit.disabled = false;
      loginSpinner.style.display = 'none';
      showAuthError(loginErrorMsg, 'Connection failed. Please verify BiliSense server is running.');
      console.error('Login API error:', err);
    });
  });
  
  // Handle password reset submission
  resetForm.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const name = document.getElementById('reset-name').value.trim();
    const username = document.getElementById('reset-username').value.trim();
    const newPassword = document.getElementById('reset-new-password').value;
    const confirmPassword = document.getElementById('reset-confirm-password').value;
    
    resetErrorMsg.style.display = 'none';
    resetSuccessMsg.style.display = 'none';

    if (newPassword.length < 6) {
      showAuthError(resetErrorMsg, 'Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      showAuthError(resetErrorMsg, 'Passwords do not match.');
      return;
    }
    
    btnResetSubmit.disabled = true;
    resetSpinner.style.display = 'inline-block';
    
    fetch(`${SERVER_URL}/api/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name,
        username,
        newpassword: newPassword,
        confirm_password: confirmPassword
      })
    })
    .then(response => response.json().then(data => ({ status: response.status, body: data })))
    .then(({ status, body }) => {
      btnResetSubmit.disabled = false;
      resetSpinner.style.display = 'none';
      
      if (status === 200 && body.success) {
        resetSuccessMsg.textContent = 'Password has been reset successfully! Redirecting to login...';
        resetSuccessMsg.style.display = 'block';
        resetForm.reset();
        
        // Return to login after 2 seconds
        setTimeout(() => {
          resetCard.style.display = 'none';
          loginCard.style.display = 'block';
          document.getElementById('login-username').value = username;
          resetSuccessMsg.style.display = 'none';
        }, 2000);
      } else {
        showAuthError(resetErrorMsg, body.error || 'Password reset failed.');
      }
    })
    .catch(err => {
      btnResetSubmit.disabled = false;
      resetSpinner.style.display = 'none';
      showAuthError(resetErrorMsg, 'Connection failed. Please verify BiliSense server is running.');
      console.error('Reset password API error:', err);
    });
  });
  
  // Handle logout
  btnLogout.addEventListener('click', () => {
    localStorage.removeItem('bilisense_auth_session');
    sessionStorage.removeItem('bilisense_auth_session');
    logoutUser();
  });
  
  function showAuthError(element, message) {
    element.textContent = message;
    element.style.display = 'block';
    element.style.animation = 'none';
    element.offsetHeight; /* trigger reflow */
    element.style.animation = 'shake 0.4s ease-in-out';
  }
  
  function loginUser(user) {
    appState.isAuthenticated = true;
    appState.currentUser = user;
    
    userDisplayName.textContent = user.name;
    userDisplayUsername.textContent = `@${user.username}`;
    
    const initials = user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    userAvatarInitials.textContent = initials || 'U';
    
    authContainer.style.display = 'none';
    appContainer.style.display = 'grid';
    
    btnLogout.style.display = 'flex';
    userProfileBadge.style.display = 'flex';
    
    loginForm.reset();
  }
  
  function logoutUser() {
    appState.isAuthenticated = false;
    appState.currentUser = null;
    
    authContainer.style.display = 'flex';
    appContainer.style.display = 'none';
    
    // Ensure we show the login card and hide others
    loginCard.style.display = 'block';
    signupCard.style.display = 'none';
    resetCard.style.display = 'none';
    
    btnLogout.style.display = 'none';
    userProfileBadge.style.display = 'none';
  }
  
  const cachedSession = localStorage.getItem('bilisense_auth_session') || sessionStorage.getItem('bilisense_auth_session');
  if (cachedSession) {
    try {
      const session = JSON.parse(cachedSession);
      if (session && session.user) {
        loginUser(session.user);
      } else {
        logoutUser();
      }
    } catch (e) {
      logoutUser();
    }
  } else {
    logoutUser();
  }
}


// --- NAVIGATION LOGIC ---
function navigateToView(targetView) {
  const views = document.querySelectorAll('.tab-view');
  const navItems = document.querySelectorAll('.nav-item');
  
  const viewMeta = {
    'diagnostic-view': {
      title: 'Multimodal Diagnostics',
      subtitle: 'Enter clinical parameters and upload neonate skin photography'
    },
    'results-view': {
      title: 'Diagnostic Report',
      subtitle: 'AI-powered multimodal analysis results'
    }
  };

  // Switch active view with transition
  views.forEach(view => {
    view.classList.remove('active-view');
    if (view.id === targetView) {
      view.classList.add('active-view');
    }
  });

  // Toggle active states in nav (if targetView is a main nav tab)
  navItems.forEach(item => {
    const target = item.getAttribute('data-target');
    if (target === targetView) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });
  
  // Update header headings
  if (viewMeta[targetView]) {
    document.getElementById('view-title').textContent = viewMeta[targetView].title;
    document.getElementById('view-subtitle').textContent = viewMeta[targetView].subtitle;
  }
  
  appState.activeView = targetView;
}

function initNavigation() {
  const navItems = document.querySelectorAll('.nav-item');
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const targetView = item.getAttribute('data-target');
      navigateToView(targetView);
    });
  });
}

// --- IMAGE UPLOAD & CANVAS PIXEL ANALYSIS ---
function initUploadHandlers() {
  const dropZone = document.getElementById('drop-zone');
  const imageUpload = document.getElementById('image-upload');
  const previewPanel = document.getElementById('image-preview-panel');
  const previewImg = document.getElementById('image-preview');
  const removeImgBtn = document.getElementById('remove-img');

  // Click on drop zone triggers file selector
  dropZone.addEventListener('click', () => imageUpload.click());

  // Drag and drop events
  ['dragenter', 'dragover'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
    }, false);
  });

  dropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length > 0) {
      handleImageFile(files[0]);
    }
  });

  imageUpload.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleImageFile(e.target.files[0]);
    }
  });

  removeImgBtn.addEventListener('click', (e) => {
    e.stopPropagation(); // Prevent triggering dropZone click
    resetImageUpload();
  });
}

function handleImageFile(file) {
  if (!file.type.startsWith('image/')) {
    alert('Please upload a valid image file (PNG/JPEG).');
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    const imgElement = document.getElementById('image-preview');
    imgElement.src = e.target.result;
    
    // Display preview panel, hide drop zone
    document.getElementById('drop-zone').style.display = 'none';
    document.getElementById('image-preview-panel').style.display = 'block';
    
    appState.selectedImage = e.target.result;
    appState.selectedImageFile = file;
    
    // Perform simulated pixel analysis to calculate skin yellowness index
    analyzeSkinYellowness(e.target.result);
  };
  reader.readAsDataURL(file);
}

function resetImageUpload() {
  document.getElementById('image-upload').value = '';
  document.getElementById('drop-zone').style.display = 'flex';
  document.getElementById('image-preview-panel').style.display = 'none';
  document.getElementById('image-preview').src = '';
  appState.selectedImage = null;
  appState.selectedImageFile = null;
  appState.yellownessScore = 0.0;
}

/**
 * Image processing function: Loads the image in an off-screen canvas 
 * and measures jaundice yellowness by examining RGB balance.
 * Yellow reflects high Red & Green, low Blue. 
 * Formula: Yellowness = (Red + Green)/2 - Blue
 */
function analyzeSkinYellowness(imageSrc) {
  const img = new Image();
  img.src = imageSrc;
  img.onload = () => {
    // Create an off-screen canvas
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    // Resize for efficiency (224x224 to match EfficientNet input size)
    canvas.width = 224;
    canvas.height = 224;
    
    ctx.drawImage(img, 0, 0, 224, 224);
    
    try {
      const imgData = ctx.getImageData(0, 0, 224, 224);
      const data = imgData.data;
      let totalR = 0, totalG = 0, totalB = 0;
      
      // Sample pixels
      for (let i = 0; i < data.length; i += 4) {
        totalR += data[i];     // Red
        totalG += data[i+1];   // Green
        totalB += data[i+2];   // Blue
      }
      
      const numPixels = data.length / 4;
      const avgR = totalR / numPixels;
      const avgG = totalG / numPixels;
      const avgB = totalB / numPixels;
      
      // Calculate jaundice yellowness score
      // A yellowish skin tone has high R and G, lower B
      let yellowness = ((avgR + avgG) / 2.0) - avgB;
      
      // Normalize to a 0.0 to 10.0 scale for our fusion engine
      yellowness = Math.max(0, Math.min(10, (yellowness / 30.0)));
      
      appState.yellownessScore = parseFloat(yellowness.toFixed(2));
      console.log('Analyzed skin yellowness:', appState.yellownessScore);
      
    } catch (e) {
      // Fallback in case of CORS or browser canvas restrictions
      console.warn('Canvas pixel read restricted. Using visual baseline.');
      appState.yellownessScore = parseFloat((4.5 + Math.random() * 4).toFixed(2));
    }
  };
}

// --- DIAGNOSTIC ENGINE SIMULATION ---
function initDiagnosticForm() {
  const form = document.getElementById('diagnostic-form');
  const resetBtn = document.getElementById('btn-reset');
  
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const gestationalAge = parseFloat(document.getElementById('gestational-age').value);
    const birthWeight = parseFloat(document.getElementById('birth-weight').value);
    const postnatalAge = parseFloat(document.getElementById('postnatal-age').value);
    
    if (!appState.selectedImage) {
      alert('Please upload a neonatal skin image to continue.');
      return;
    }
    
    runMultimodalFusionPrediction(gestationalAge, birthWeight, postnatalAge);
  });
  
  resetBtn.addEventListener('click', () => {
    form.reset();
    resetImageUpload();
    document.getElementById('results-content').style.display = 'none';
    document.getElementById('results-placeholder').style.display = 'flex';
    navigateToView('diagnostic-view');
  });
}

function runMultimodalFusionPrediction(gestation, weight, age) {
  if (!appState.selectedImageFile) {
    alert('Please upload a neonatal skin image to continue.');
    return;
  }

  // Show loading indicator in button
  const diagnoseBtn = document.getElementById('btn-diagnose');
  const originalBtnHtml = diagnoseBtn.innerHTML;
  diagnoseBtn.disabled = true;
  diagnoseBtn.innerHTML = `
    <svg class="pulse-animation" viewBox="0 0 24 24" style="width: 20px; height: 20px; fill: currentColor; display: inline-block; margin-right: 8px;">
      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H7c0-2.76 2.24-5 5-5s5 2.24 5 5c0 1.04-.42 1.99-1.07 2.25z"/>
    </svg>
    Analyzing via AI Fusion...
  `;

  const formData = new FormData();
  formData.append('image', appState.selectedImageFile);
  formData.append('gestational_age', gestation);
  formData.append('weight', weight);
  formData.append('age', age);

  fetch(`${SERVER_URL}/predict`, {
    method: 'POST',
    body: formData
  })
    .then(response => {
      if (!response.ok) {
        throw new Error('Server returned an error');
      }
      return response.json();
    })
    .then(data => {
      diagnoseBtn.disabled = false;
      diagnoseBtn.innerHTML = originalBtnHtml;
      
      if (data.success) {
        displayDiagnosticReport(data.probability, data.clinical_risk_index, data.spectral_yellowness);
      } else {
        alert('AI prediction error: ' + (data.error || 'Unknown error'));
      }
    })
    .catch(err => {
      diagnoseBtn.disabled = false;
      diagnoseBtn.innerHTML = originalBtnHtml;
      console.error(err);
      alert('Failed to connect to the local AI Model Server. Please make sure the server.py backend is running.');
    });
}

function displayDiagnosticReport(prob, clinicalScore, visualScore) {
  // Switch to the results page view
  navigateToView('results-view');
  
  // Hide placeholder, display report panel
  document.getElementById('results-placeholder').style.display = 'none';
  document.getElementById('results-content').style.display = 'block';
  
  const probPercent = Math.round(prob * 100);
  
  // Animate text counter
  const probEl = document.getElementById('result-probability');
  let currentVal = 0;
  const duration = 1200; // ms
  const stepTime = 15;
  const steps = duration / stepTime;
  const increment = probPercent / steps;
  
  const counterTimer = setInterval(() => {
    currentVal += increment;
    if (currentVal >= probPercent) {
      probEl.textContent = `${probPercent}%`;
      clearInterval(counterTimer);
    } else {
      probEl.textContent = `${Math.round(currentVal)}%`;
    }
  }, stepTime);
  
  // Animate progress ring
  const circle = document.getElementById('gauge-fill-ring');
  const radius = circle.r.baseVal.value;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (prob * circumference);
  circle.style.strokeDashoffset = offset;
  
  // Update clinical details
  document.getElementById('clinical-risk-score').textContent = clinicalScore.toFixed(2);
  document.getElementById('image-yellowness-score').textContent = visualScore.toFixed(2);
  
  // Alert box and classification category based on probability
  const alertBox = document.getElementById('result-alert');
  const alertIconPath = document.getElementById('alert-icon-path');
  const alertCat = document.getElementById('result-category');
  const alertRec = document.getElementById('result-recommendation');
  
  // Clean classes
  alertBox.className = 'alert-box';
  
  if (probPercent < 35) {
    // Normal / Safe
    alertBox.classList.add('alert-safe');
    alertCat.textContent = 'Screening Result: Low Jaundice Risk';
    alertRec.textContent = 'Bili-Index matches healthy reference guidelines. Bilirubin levels are physiological. Continue standard neonatal observation.';
    // Stethoscope / check path
    alertIconPath.setAttribute('d', 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z');
  } else if (probPercent < 70) {
    // Elevated / Warning
    alertBox.classList.add('alert-warning');
    alertCat.textContent = 'Screening Result: Moderate Risk';
    alertRec.textContent = 'Bili-Index indicates early bilirubin buildup. Recommend conducting a transcutaneous bilirubinometer (TcB) scan to confirm levels.';
    // Warning triangle path
    alertIconPath.setAttribute('d', 'M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z');
  } else {
    // Critical / Danger
    alertBox.classList.add('alert-danger');
    alertCat.textContent = 'Screening Result: High Jaundice Risk';
    alertRec.textContent = 'Critical Bili-Index detected. High likelihood of clinically significant jaundice (Bilirubin ≥ 12 mg/dL). Strongly recommend immediate serum blood testing (TsB) and pediatrician check-up.';
    // Alert / Octagon path
    alertIconPath.setAttribute('d', 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v4z');
  }
}


