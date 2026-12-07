lucide.createIcons();

const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const submitBtn = document.getElementById('submit-btn');
const toggleText = document.getElementById('toggle-text');
const nameGroup = document.getElementById('name-group');
const messageBox = document.getElementById('message-box');

let isLogin = true;

// Check if user is already logged in
const token = localStorage.getItem('eclipseToken');
if (token) {
    const user = JSON.parse(localStorage.getItem('eclipseUser'));
    if (user && user.isAdmin) {
        window.location.href = 'admin.html';
    } else {
        window.location.href = 'index.html';
    }
}

// Toggle between Login and Signup
toggleText.addEventListener('click', () => {
    isLogin = !isLogin;
    if (isLogin) {
        authTitle.textContent = 'Sign In';
        submitBtn.textContent = 'Sign In';
        nameGroup.style.display = 'none';
        toggleText.textContent = "Don't have an account? Sign Up";
        messageBox.className = 'message';
    } else {
        authTitle.textContent = 'Create Account';
        submitBtn.textContent = 'Sign Up';
        nameGroup.style.display = 'block';
        toggleText.textContent = "Already have an account? Sign In";
        messageBox.className = 'message';
    }
});

function showMessage(msg, type) {
    messageBox.textContent = msg;
    messageBox.className = `message ${type}`;
}

// Handle Form Submission
authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const name = document.getElementById('name').value;
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    submitBtn.disabled = true;
    submitBtn.textContent = 'Processing...';
    messageBox.className = 'message';

    const endpoint = isLogin ? '/api/login' : '/api/signup';
    const body = isLogin ? { email, password } : { name, email, password };

    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        const data = await response.json();

        if (!response.ok) {
            showMessage(data.error || 'Something went wrong.', 'error');
            submitBtn.disabled = false;
            submitBtn.textContent = isLogin ? 'Sign In' : 'Sign Up';
            return;
        }

        if (isLogin) {
            localStorage.setItem('eclipseToken', data.token);
            localStorage.setItem('eclipseUser', JSON.stringify(data.user));
            showMessage('Login successful! Redirecting...', 'success');
            
            setTimeout(() => {
                if (data.user.isAdmin) {
                    window.location.href = 'admin.html';
                } else {
                    window.location.href = 'index.html';
                }
            }, 1500);
        } else {
            showMessage('Account created! Please sign in.', 'success');
            setTimeout(() => {
                toggleText.click();
                document.getElementById('password').value = '';
            }, 2000);
        }
    } catch (error) {
        showMessage('Network error. Please try again.', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = isLogin ? 'Sign In' : 'Sign Up';
    }
});