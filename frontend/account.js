// ============================================
// GO RESUME — ACCOUNT UI
// Persistent account state is server-side. No password or auth session is
// stored in localStorage; the server session is an HttpOnly cookie.
// ============================================
(function initAccountUI() {
    const DEMO_KEY = "goResume.demo";
    let outsideClickHandler = null;

    async function getCanonicalOrigin() {
        try {
            const response = await fetch("/api/app-url", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
            if (!response.ok) return "";
            const data = await response.json();
            return String(data?.origin || "").replace(/\/$/, "");
        } catch (_) { return ""; }
    }

    async function getSession() {
        try {
            if (localStorage.getItem(DEMO_KEY) === "true" || sessionStorage.getItem(DEMO_KEY) === "true") return { name: "Demo User", email: "demo@goresume.local", demo: true };
            const response = await fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
            if (!response.ok) return null;
            const data = await response.json();
            return data?.authenticated ? { ...data.user, demo: false } : null;
        } catch (_) { return null; }
    }

    function initials(name, email) {
        const source = String(name || email || "U").trim();
        const parts = source.split(/\s+/).filter(Boolean);
        return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : source.slice(0, 2).toUpperCase();
    }

    function escapeHTML(value) { return String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#039;"); }

    function injectHistoryStyles() {
        if (document.getElementById("goResumeHistoryAccountStyles")) return;
        const style = document.createElement("style");
        style.id = "goResumeHistoryAccountStyles";
        style.textContent = `
            .history-account-btn{width:100%;display:flex;align-items:center;gap:11px;border:0;background:transparent;color:#eef3ff;padding:13px 4px;text-align:left;cursor:pointer;border-radius:10px;transition:background .2s,transform .2s}
            .history-account-btn:hover{background:rgba(255,255,255,.055);transform:translateX(2px)}
            .history-account-icon{width:34px;height:34px;display:grid;place-items:center;border-radius:10px;background:rgba(108,126,255,.12);border:1px solid rgba(130,145,255,.16);font-size:15px}
            .history-account-copy{display:flex;flex-direction:column;gap:2px}.history-account-copy strong{font-size:13px}.history-account-copy small{font-size:10px;opacity:.48}
        `;
        document.head.appendChild(style);
    }

    function consumeLinkedInCallback() {
        const url = new URL(window.location.href);
        const state = url.searchParams.get("linkedin");
        const message = url.searchParams.get("message") || "";
        if (state) { url.searchParams.delete("linkedin"); url.searchParams.delete("message"); window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`); }
        try { sessionStorage.removeItem("goResume.linkedin.token"); } catch (_) {}
        return state ? { state, message } : null;
    }

    async function getLinkedInStatus() {
        try {
            const response = await fetch("/api/linkedin/me", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
            if (!response.ok) return { connected: false };
            const data = await response.json();
            return data?.connected === true ? data : { connected: false };
        } catch (_) { return { connected: false }; }
    }

    async function waitForLinkedInStatus(attempts = 8, delay = 500) {
        for (let i = 0; i < attempts; i++) { const status = await getLinkedInStatus(); if (status.connected) return status; if (i < attempts - 1) await new Promise(resolve => setTimeout(resolve, delay)); }
        return { connected: false };
    }

    async function disconnectLinkedIn() {
        try { const response = await fetch("/api/linkedin/logout", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } }); return response.ok; } catch (_) { return false; }
    }

    async function logoutAccount() {
        try { await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } }); } catch (_) {}
        sessionStorage.removeItem(DEMO_KEY); localStorage.removeItem(DEMO_KEY); sessionStorage.removeItem("goResume.linkedin.token"); window.location.replace("/frontend/login.html");
    }

    function showToast(type, title, message) {
        const existing = document.querySelector(".go-resume-toast"); if (existing) existing.remove();
        const icon = type === "success" ? "✓" : "!";
        const toast = document.createElement("div"); toast.className = `go-resume-toast ${type}`; toast.setAttribute("role", "status");
        toast.innerHTML = `<div class="go-resume-toast-icon">${icon}</div><div class="go-resume-toast-content"><strong>${escapeHTML(title)}</strong><span>${escapeHTML(message)}</span></div><button class="go-resume-toast-close" type="button" aria-label="Dismiss notification">×</button><div class="go-resume-toast-progress"></div>`;
        document.body.appendChild(toast);
        const dismiss = () => { if (toast.isConnected) { toast.classList.add("is-leaving"); setTimeout(() => toast.remove(), 260); } };
        toast.querySelector(".go-resume-toast-close").addEventListener("click", dismiss); const timer = setTimeout(dismiss, 5500); toast.addEventListener("mouseenter", () => clearTimeout(timer), { once: true });
    }

    function showLinkedInNotice(notice, linkedIn) {
        if (!notice) return;
        window.setTimeout(() => {
            if (notice.state === "connected") {
                if (linkedIn?.connected) showToast("success", "LinkedIn connected", "Your verified LinkedIn identity is ready for your next resume analysis.");
                else showToast("error", "Connection needs attention", "LinkedIn authorization finished, but the session could not be verified. Please reconnect.");
            } else if (notice.state === "error") showToast("error", "LinkedIn connection failed", notice.message || "Please try again in a moment.");
        }, 350);
    }

    async function render() {
        const area = document.getElementById("accountArea"); if (!area) return;
        const canonicalOrigin = await getCanonicalOrigin();
        if (canonicalOrigin && canonicalOrigin !== window.location.origin) { window.location.replace(`${canonicalOrigin}${window.location.pathname}${window.location.search}${window.location.hash}`); return; }
        const callbackNotice = consumeLinkedInCallback();
        const session = await getSession();
        if (!session?.email) { window.location.replace("/frontend/login.html"); return; }

        injectHistoryStyles();
        const name = String(session.name || session.email.split("@")[0] || "User").trim();
        const email = String(session.email || "").trim();
        const label = session.demo ? "Demo account" : "Signed in";
        const linkedIn = callbackNotice?.state === "connected" ? await waitForLinkedInStatus() : await getLinkedInStatus();

        area.innerHTML = `<div class="account-menu" id="accountMenu"><button class="account-trigger" id="accountTrigger" type="button" aria-expanded="false" aria-controls="accountDropdown"><span class="account-avatar">${escapeHTML(initials(name,email))}</span><span class="account-copy"><strong>${escapeHTML(name)}</strong><small>${escapeHTML(label)}</small></span><span class="account-chevron">⌄</span></button><div class="account-dropdown" id="accountDropdown" hidden><div class="account-dropdown-head"><span class="account-avatar large">${escapeHTML(initials(name,email))}</span><div><strong>${escapeHTML(name)}</strong><small>${escapeHTML(email)}</small></div></div><div class="account-divider"></div><div class="linkedin-account-status ${linkedIn.connected ? "connected" : ""}"><div><strong>LinkedIn</strong><small>${linkedIn.connected ? "Profile connected and verified" : "Not connected"}</small></div>${linkedIn.connected ? '<button class="linkedin-disconnect-btn" id="disconnectLinkedIn" type="button">Disconnect</button>' : '<button class="linkedin-connect-btn" id="connectLinkedIn" type="button">Connect</button>'}</div><button class="history-account-btn" id="historyAccountBtn" type="button"><span class="history-account-icon">↗</span><span class="history-account-copy"><strong>Analysis History</strong><small>View detailed past analyses</small></span></button><div class="account-divider"></div><button class="logout-btn" id="logoutBtn" type="button">Log out</button></div></div>`;

        const trigger = document.getElementById("accountTrigger"); const dropdown = document.getElementById("accountDropdown");
        if (outsideClickHandler) document.removeEventListener("click", outsideClickHandler);
        outsideClickHandler = event => { if (!document.getElementById("accountMenu")?.contains(event.target)) { dropdown.hidden = true; trigger.setAttribute("aria-expanded", "false"); } };
        document.addEventListener("click", outsideClickHandler);
        trigger.addEventListener("click", () => { const open = dropdown.hidden; dropdown.hidden = !open; trigger.setAttribute("aria-expanded", String(open)); });
        document.getElementById("historyAccountBtn")?.addEventListener("click", () => { window.location.assign("/frontend/history.html"); });
        const logout = document.getElementById("logoutBtn"); const connect = document.getElementById("connectLinkedIn"); const disconnect = document.getElementById("disconnectLinkedIn");
        if (connect) connect.addEventListener("click", () => { connect.disabled = true; connect.textContent = "Connecting..."; window.location.assign("/api/linkedin/login"); });
        if (disconnect) disconnect.addEventListener("click", async () => { disconnect.disabled = true; disconnect.textContent = "Disconnecting..."; const cleared = await disconnectLinkedIn(); if (!cleared) { disconnect.disabled = false; disconnect.textContent = "Disconnect"; showToast("error", "Disconnect failed", "The LinkedIn session could not be cleared. Please try again."); return; } showToast("success", "LinkedIn disconnected", "The authenticated LinkedIn session has been cleared."); await render(); });
        logout.addEventListener("click", logoutAccount); showLinkedInNotice(callbackNotice, linkedIn);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
})();