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

// Authentication must always happen on the same stable origin. If a user opens
// a Vercel preview/deployment URL, logging in there would create a cookie on
// that hostname and then account.js would redirect to production, where an
// older account cookie could still be present. That can make the wrong account
// appear to be signed in. Resolve the canonical origin before any auth action.
async function getCanonicalOrigin() {
    try {
        const response = await fetch("/api/app-url", {
            credentials: "same-origin",
            cache: "no-store",
            headers: { Accept: "application/json" }
        });
        if (!response.ok) return "";
        const data = await response.json();
        return String(data?.origin || "").replace(/\/$/, "");
    } catch (_) {
        return "";
    }
}

async function ensureCanonicalOrigin() {
    const canonicalOrigin = await getCanonicalOrigin();
    if (canonicalOrigin && canonicalOrigin !== window.location.origin) {
        window.location.replace(canonicalOrigin + window.location.pathname + window.location.search + window.location.hash);
        return false;
    }
    return true;
}

function validCredentials(email, password) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && String(password || "").length >= 8;
}

// Resolve the canonical origin once when the auth page opens. If the user
// landed on a Vercel preview/alias, the redirect happens before credentials
// are entered rather than after the Sign in button is pressed.
let canonicalOriginReady = false;
const canonicalOriginPromise = ensureCanonicalOrigin().then(result => {
    canonicalOriginReady = result;
    return result;
}).catch(() => {
    canonicalOriginReady = true;
    return true;
});

// Never allow the user to submit credentials while the canonical-origin
// check is still pending. Otherwise a slow /api/app-url response can finish
// after the click and redirect the page, which looks like the login page
// "restarted" and forces the user to enter credentials again.
const initialAuthReady = canonicalOriginPromise.then(ready => {
    const submit = document.querySelector('#loginForm button[type="submit"]');
    if (submit && ready) {
        submit.disabled = false;
        submit.removeAttribute("aria-disabled");
    }
    return ready;
});
const initialLoginButton = document.querySelector('#loginForm button[type="submit"]');
if (initialLoginButton) {
    initialLoginButton.disabled = true;
    initialLoginButton.setAttribute("aria-disabled", "true");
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
    if (!response.ok) {
        const error = new Error(data.error || "Authentication request failed.");
        error.code = data.code;
        error.status = response.status;
        throw error;
    }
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
            // Wait for the initial canonical-origin check to settle. On the
            // production origin this is already resolved; on a preview/alias the
            // page redirects before credentials are submitted.
            if (!(await initialAuthReady)) return;
            const data = await callAuth("/api/auth/login", { email, password });

            // Verify that the cookie just issued resolves to the same account
            // before opening the workspace. This prevents an origin/session
            // mismatch from silently displaying another user's workspace.
            const sessionResponse = await fetch("/api/auth/me", {
                credentials: "same-origin",
                cache: "no-store",
                headers: { Accept: "application/json" }
            });
            const sessionData = await sessionResponse.json().catch(() => ({}));
            if (!sessionResponse.ok || !sessionData?.authenticated ||
                sessionData.user?.id !== data.user?.id ||
                normalizeEmail(sessionData.user?.email) !== normalizeEmail(data.user?.email)) {
                throw new Error("Your sign-in session could not be verified. Please sign in again.");
            }

            sessionStorage.removeItem(GO_RESUME_DEMO);
            localStorage.removeItem(GO_RESUME_DEMO);
            setMessage("Signed in. Opening your workspace...", "success");
            window.setTimeout(goToWorkspace, 250);
            return data;
        } catch (error) {
            setMessage(error.message);
            const verifyLink = document.getElementById("loginVerifyLink");
            if (verifyLink && error.code === "EMAIL_NOT_VERIFIED") {
                verifyLink.href = "register.html?verify=" + encodeURIComponent(email);
                verifyLink.hidden = false;
            }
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

async function otpFeaturesEnabled() {
    try {
        const result = await fetch("/api/app-url", {
            credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" }
        });
        return result.ok && (await result.json()).emailVerificationEnabled === true;
    } catch (_) { return false; }
}
const forgotPassword = document.getElementById("forgotPassword");
if (forgotPassword) {
    forgotPassword.addEventListener("click", async event => {
        event.preventDefault();
        if (!(await ensureCanonicalOrigin())) return;
        if (!(await otpFeaturesEnabled())) {
            setMessage("Email-based password recovery is being configured. Please try again later.");
            return;
        }
        document.getElementById("loginForm").hidden = true;
        document.getElementById("passwordRecovery").hidden = false;
        document.getElementById("resetEmail").value = document.getElementById("loginEmail").value;
        document.getElementById("resetEmail").focus();
    });
}
const resetRequestForm = document.getElementById("resetRequestForm");
if (resetRequestForm) {
    resetRequestForm.addEventListener("submit", async event => {
        event.preventDefault();
        const email = normalizeEmail(document.getElementById("resetEmail").value);
        const message = document.getElementById("recoveryMessage");
        const button = resetRequestForm.querySelector('button[type="submit"]');
        button.disabled = true;
        try {
            await callAuth("/api/auth/login", { action: "request-password-reset", email });
            message.textContent = "If the address is registered, a reset code has been sent.";
            message.style.color = "#5eead4";
            resetRequestForm.hidden = true;
            document.getElementById("resetCompleteForm").hidden = false;
        } catch (error) {
            message.textContent = error.message;
            message.style.color = "#fb7185";
        } finally { button.disabled = false; }
    });
}
const resetCompleteForm = document.getElementById("resetCompleteForm");
if (resetCompleteForm) {
    resetCompleteForm.addEventListener("submit", async event => {
        event.preventDefault();
        const password = document.getElementById("resetNewPassword").value;
        const confirm = document.getElementById("resetNewConfirm").value;
        const message = document.getElementById("recoveryMessage");
        if (password.length < 8 || password !== confirm) {
            message.style.color = "#fb7185";
            message.textContent = "Passwords must match and contain at least 8 characters.";
            return;
        }
        const button = resetCompleteForm.querySelector('button[type="submit"]');
        button.disabled = true;
        try {
            await callAuth("/api/auth/login", {
                action: "reset-password", email: normalizeEmail(document.getElementById("resetEmail").value),
                code: document.getElementById("resetCode").value.trim(), password
            });
            resetCompleteForm.hidden = true;
            message.style.color = "#5eead4";
            message.textContent = "Password updated. You can now sign in with your new password.";
        } catch (error) {
            message.textContent = error.message;
            message.style.color = "#fb7185";
        } finally { button.disabled = false; }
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
            if (!(await ensureCanonicalOrigin())) return;
            const data = await callAuth("/api/auth/register", { name, email, password });
            if (data.verificationRequired) {
                document.getElementById("registerPassword").value = "";
                document.getElementById("registerConfirm").value = "";
                showEmailVerification(email);
                return;
            }

            // Registration also issues an HttpOnly session cookie. Verify that
            // the browser can immediately resolve that cookie to the account
            // just created before navigating to the workspace.
            const sessionResponse = await fetch("/api/auth/me", {
                credentials: "same-origin",
                cache: "no-store",
                headers: { Accept: "application/json" }
            });
            const sessionData = await sessionResponse.json().catch(() => ({}));
            if (!sessionResponse.ok || !sessionData?.authenticated ||
                sessionData.user?.id !== data.user?.id ||
                normalizeEmail(sessionData.user?.email) !== normalizeEmail(data.user?.email)) {
                throw new Error("Your account was created, but its sign-in session could not be verified. Please sign in using the account you just created.");
            }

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

let pendingVerificationEmail = "";
function showEmailVerification(email) {
    pendingVerificationEmail = normalizeEmail(email);
    const form = document.getElementById("registerForm");
    const panel = document.getElementById("emailVerificationPanel");
    if (!panel || !form) return;
    form.hidden = true;
    panel.hidden = false;
    const description = document.getElementById("verifyDescription");
    description.textContent = "Enter the six-digit code sent to " + pendingVerificationEmail + ". It expires after 10 minutes.";
    document.getElementById("verificationCode").focus();
}
const verifyParam = new URLSearchParams(window.location.search).get("verify");
if (verifyParam && document.getElementById("emailVerificationPanel")) {
    otpFeaturesEnabled().then(enabled => {
        if (enabled) showEmailVerification(verifyParam);
    });
}
const emailVerificationForm = document.getElementById("emailVerificationForm");
if (emailVerificationForm) {
    emailVerificationForm.addEventListener("submit", async event => {
        event.preventDefault();
        const button = emailVerificationForm.querySelector('button[type="submit"]');
        const message = document.getElementById("verificationMessage");
        button.disabled = true;
        try {
            if (!(await ensureCanonicalOrigin())) return;
            const data = await callAuth("/api/auth/register", {
                action: "verify-email", email: pendingVerificationEmail,
                code: document.getElementById("verificationCode").value.trim()
            });
            const check = await fetch("/api/auth/me", {
                credentials: "same-origin", cache: "no-store"
            });
            const verified = await check.json().catch(() => ({}));
            if (!check.ok || !verified?.authenticated ||
                verified.user?.id !== data.user?.id) {
                throw new Error("Email verified, but your session could not be confirmed. Please sign in.");
            }
            sessionStorage.removeItem(GO_RESUME_DEMO);
            localStorage.removeItem(GO_RESUME_DEMO);
            message.style.color = "#5eead4";
            message.textContent = "Email verified. Opening your workspace...";
            window.setTimeout(goToWorkspace, 300);
        } catch (error) {
            message.style.color = "#fb7185";
            message.textContent = error.message;
        } finally { button.disabled = false; }
    });
}
const resendVerification = document.getElementById("resendVerificationCode");
if (resendVerification) {
    resendVerification.addEventListener("click", async () => {
        const message = document.getElementById("verificationMessage");
        resendVerification.disabled = true;
        try {
            await callAuth("/api/auth/register", { action: "resend-verification", email: pendingVerificationEmail });
            message.style.color = "#5eead4";
            message.textContent = "If verification is pending, a new code may have been sent.";
        } catch (error) {
            message.style.color = "#fb7185";
            message.textContent = error.message;
        } finally { resendVerification.disabled = false; }
    });
}
