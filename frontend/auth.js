const GO_RESUME_DEMO = "goResume.demo";

function goToWorkspace() {
    window.location.href = "home.html";
}

function setMessage(message, type = "error") {
    const element = document.getElementById("loginMessage") || document.getElementById("registerMessage");
    if (!element) return;
    element.textContent = message;
    element.style.color = type === "success" ? "#5eead4" : "#fb7185";
}

function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
}

function validCredentials(email, password) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && String(password || "").length >= 8;
}

async function callAuth(path, payload) {
    const response = await fetch(path, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload)
    });
    let data = {};
    try { data = await response.json(); } catch (_) {}
    if (!response.ok) throw new Error(data.error || "Authentication request failed.");
    return data;
}

document.querySelectorAll(".password-toggle").forEach(button => {
    button.addEventListener("click", () => {
        const input = document.getElementById(button.dataset.target);
        if (!input) return;
        const visible = input.type === "text";
        input.type = visible ? "password" : "text";
        button.textContent = visible ? "Show" : "Hide";
        button.setAttribute("aria-label", visible ? "Show password" : "Hide password");
    });
});

const loginForm = document.getElementById("loginForm");
if (loginForm) {
    loginForm.addEventListener("submit", async event => {
        event.preventDefault();
        const email = normalizeEmail(document.getElementById("loginEmail").value);
        const password = document.getElementById("loginPassword").value;
        if (!validCredentials(email, password)) {
            setMessage("Enter a valid email and password of at least 8 characters.");
            return;
        }
        const button = loginForm.querySelector('button[type="submit"]');
        if (button) { button.disabled = true; button.textContent = "Signing in..."; }
        try {
            const data = await callAuth("/api/auth/login", { email, password });
            sessionStorage.removeItem(GO_RESUME_DEMO);
            localStorage.removeItem(GO_RESUME_DEMO);
            setMessage("Signed in. Opening your workspace...", "success");
            window.setTimeout(goToWorkspace, 250);
            return data;
        } catch (error) {
            setMessage(error.message);
        } finally {
            if (button) { button.disabled = false; button.textContent = "Sign In"; }
        }
    });
}

const demoLogin = document.getElementById("demoLogin");
if (demoLogin) {
    demoLogin.addEventListener("click", () => {
        sessionStorage.setItem(GO_RESUME_DEMO, "true");
        localStorage.setItem(GO_RESUME_DEMO, "true");
        goToWorkspace();
    });
}

const forgotPassword = document.getElementById("forgotPassword");
if (forgotPassword) {
    forgotPassword.addEventListener("click", event => {
        event.preventDefault();
        setMessage("Password recovery is not available yet. Please contact support or create a new account.");
    });
}

const registerForm = document.getElementById("registerForm");
if (registerForm) {
    registerForm.addEventListener("submit", async event => {
        event.preventDefault();
        const name = document.getElementById("registerName").value.trim();
        const email = normalizeEmail(document.getElementById("registerEmail").value);
        const password = document.getElementById("registerPassword").value;
        const confirm = document.getElementById("registerConfirm").value;
        const message = document.getElementById("registerMessage");

        if (!name || name.length > 100 || !validCredentials(email, password)) {
            message.textContent = "Enter your name, a valid email and an 8+ character password.";
            return;
        }
        if (password !== confirm) {
            message.textContent = "Passwords do not match.";
            return;
        }

        const button = registerForm.querySelector('button[type="submit"]');
        if (button) { button.disabled = true; button.textContent = "Creating account..."; }
        try {
            await callAuth("/api/auth/register", { name, email, password });
            sessionStorage.removeItem(GO_RESUME_DEMO);
            localStorage.removeItem(GO_RESUME_DEMO);
            message.style.color = "#5eead4";
            message.textContent = "Account created. Opening your workspace...";
            window.setTimeout(goToWorkspace, 300);
        } catch (error) {
            message.style.color = "#fb7185";
            message.textContent = error.message;
        } finally {
            if (button) { button.disabled = false; button.textContent = "Create Account"; }
        }
    });
}
