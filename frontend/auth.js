const GO_RESUME_SESSION = "goResume.session";
const GO_RESUME_ACCOUNTS = "goResume.accounts.v1";
const GO_RESUME_DEMO = "goResume.demo";

function goToWorkspace() {
    window.location.href = "home.html";
}

function setMessage(message, type = "error") {
    const element = document.getElementById("loginMessage");
    if (!element) return;
    element.textContent = message;
    element.style.color = type === "success" ? "#5eead4" : "#fb7185";
}

function validCredentials(email, password) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && password.length >= 6;
}

function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
}

function displayNameFromEmail(email) {
    const local = String(email || "").split("@")[0] || "User";
    return local.replace(/[._-]+/g, " ").replace(/\b\w/g, character => character.toUpperCase()).trim() || "User";
}

function getAccounts() {
    try {
        const accounts = JSON.parse(localStorage.getItem(GO_RESUME_ACCOUNTS) || "[]");
        return Array.isArray(accounts) ? accounts : [];
    } catch (_) {
        return [];
    }
}

function saveAccounts(accounts) {
    localStorage.setItem(GO_RESUME_ACCOUNTS, JSON.stringify(accounts));
}

async function hashPassword(password) {
    const value = String(password || "");
    if (window.crypto?.subtle && window.TextEncoder) {
        const bytes = new TextEncoder().encode(value);
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        return Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, "0")).join("");
    }
    // Fallback is only for browsers without Web Crypto; no plaintext password is stored.
    let hash = 5381;
    for (let i = 0; i < value.length; i++) hash = ((hash << 5) + hash) ^ value.charCodeAt(i);
    return `legacy-${hash >>> 0}`;
}

function setSession(session) {
    const serialized = JSON.stringify(session);
    // Keep the session across the LinkedIn OAuth round-trip. No password is stored.
    localStorage.setItem(GO_RESUME_SESSION, serialized);
    sessionStorage.setItem(GO_RESUME_SESSION, serialized);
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
            setMessage("Enter a valid registered email and password.");
            return;
        }

        const account = getAccounts().find(item => item && item.email === email);
        if (!account) {
            setMessage("No account exists for this email. Please create an account first.");
            return;
        }

        const passwordHash = await hashPassword(password);
        if (account.passwordHash !== passwordHash) {
            setMessage("Incorrect password. Please try again.");
            return;
        }

        setSession({ name: account.name || displayNameFromEmail(email), email, demo: false, signedInAt: Date.now() });
        setMessage("Signed in. Opening your workspace...", "success");
        setTimeout(goToWorkspace, 250);
    });
}

const demoLogin = document.getElementById("demoLogin");
if (demoLogin) {
    demoLogin.addEventListener("click", () => {
        const email = "demo@goresume.local";
        sessionStorage.setItem(GO_RESUME_DEMO, "true");
        localStorage.setItem(GO_RESUME_DEMO, "true");
        setSession({ name: "Demo User", email, demo: true, signedInAt: Date.now() });
        goToWorkspace();
    });
}

const forgotPassword = document.getElementById("forgotPassword");
if (forgotPassword) {
    forgotPassword.addEventListener("click", event => {
        event.preventDefault();
        setMessage("Password recovery is not available yet. Please use the account you registered in this browser.");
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

        if (!name || !validCredentials(email, password)) {
            message.textContent = "Enter your name, a valid email and a 6+ character password.";
            return;
        }
        if (password !== confirm) {
            message.textContent = "Passwords do not match.";
            return;
        }

        const accounts = getAccounts();
        if (accounts.some(item => item && item.email === email)) {
            message.textContent = "An account already exists for this email. Please sign in instead.";
            return;
        }

        const passwordHash = await hashPassword(password);
        accounts.push({ name, email, passwordHash, createdAt: Date.now() });
        saveAccounts(accounts);
        setSession({ name, email, demo: false, signedInAt: Date.now() });
        message.style.color = "#5eead4";
        message.textContent = "Account created. Opening your workspace...";
        setTimeout(goToWorkspace, 300);
    });
}
