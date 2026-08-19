const GO_RESUME_SESSION = "goResume.session";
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

function displayNameFromEmail(email) {
    const local = String(email || "").split("@")[0] || "User";
    return local
        .replace(/[._-]+/g, " ")
        .replace(/\b\w/g, character => character.toUpperCase())
        .trim() || "User";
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
    loginForm.addEventListener("submit", event => {
        event.preventDefault();
        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value;

        if (!validCredentials(email, password)) {
            setMessage("Enter a valid email and a password with at least 6 characters.");
            return;
        }

        sessionStorage.setItem(GO_RESUME_SESSION, JSON.stringify({
            name: displayNameFromEmail(email),
            email,
            demo: false,
            signedInAt: Date.now()
        }));

        setMessage("Signed in. Opening your workspace...", "success");
        setTimeout(goToWorkspace, 350);
    });
}

const demoLogin = document.getElementById("demoLogin");
if (demoLogin) {
    demoLogin.addEventListener("click", () => {
        const email = "demo@goresume.local";
        sessionStorage.setItem(GO_RESUME_DEMO, "true");
        sessionStorage.setItem(GO_RESUME_SESSION, JSON.stringify({
            name: "Demo User",
            email,
            demo: true,
            signedInAt: Date.now()
        }));
        goToWorkspace();
    });
}

const forgotPassword = document.getElementById("forgotPassword");
if (forgotPassword) {
    forgotPassword.addEventListener("click", event => {
        event.preventDefault();
        setMessage("Password recovery will be connected when the secure backend is added.");
    });
}

const registerForm = document.getElementById("registerForm");
if (registerForm) {
    registerForm.addEventListener("submit", event => {
        event.preventDefault();
        const name = document.getElementById("registerName").value.trim();
        const email = document.getElementById("registerEmail").value.trim();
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

        // UI-only registration. Never store passwords in localStorage/sessionStorage.
        sessionStorage.setItem(GO_RESUME_SESSION, JSON.stringify({
            name,
            email,
            demo: false,
            signedInAt: Date.now()
        }));
        message.style.color = "#5eead4";
        message.textContent = "Account created for this demo. Opening your workspace...";
        setTimeout(goToWorkspace, 500);
    });
}
