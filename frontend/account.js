// ============================================
// GO RESUME — ACCOUNT UI
// ============================================

(function initAccountUI() {
    const SESSION_KEY = "goResume.session";
    const LINKEDIN_NOTICE_KEY = "goResume.linkedin.notice";

    function getSession() {
        try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); }
        catch (_) { return null; }
    }

    function initials(name, email) {
        const source = String(name || email || "U").trim();
        const parts = source.split(/\s+/).filter(Boolean);
        if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
        return source.slice(0, 2).toUpperCase();
    }

    function escapeHTML(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/\"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // Consume the callback parameters immediately. This prevents refresh loops
    // and prevents the same success/error message from being processed again.
    function consumeLinkedInNotice() {
        const url = new URL(window.location.href);
        const state = url.searchParams.get("linkedin");
        const message = url.searchParams.get("message");
        if (!state) return null;

        url.searchParams.delete("linkedin");
        url.searchParams.delete("message");
        window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);

        const notice = {
            state,
            message: message || ""
        };

        try { sessionStorage.setItem(LINKEDIN_NOTICE_KEY, JSON.stringify(notice)); }
        catch (_) {}
        return notice;
    }

    function takeLinkedInNotice() {
        let notice = null;
        try {
            notice = JSON.parse(sessionStorage.getItem(LINKEDIN_NOTICE_KEY) || "null");
            sessionStorage.removeItem(LINKEDIN_NOTICE_KEY);
        } catch (_) {}
        return notice;
    }

    async function getLinkedInStatus() {
        try {
            const response = await fetch("/api/linkedin/me", {
                credentials: "same-origin",
                cache: "no-store"
            });
            if (!response.ok) return { connected: false };
            const data = await response.json();
            return data && data.connected === true ? data : { connected: false };
        } catch (_) {
            return { connected: false };
        }
    }

    function showLinkedInNotice(notice, linkedIn) {
        if (!notice) return;

        if (notice.state === "connected") {
            if (linkedIn && linkedIn.connected) {
                window.setTimeout(() => {
                    alert("LinkedIn connected successfully. Your next resume analysis will use the verified LinkedIn identity score.");
                }, 0);
            } else {
                window.setTimeout(() => {
                    alert("LinkedIn returned successfully, but the connection session was not saved. Please connect again.");
                }, 0);
            }
        } else if (notice.state === "error") {
            window.setTimeout(() => {
                alert(`LinkedIn connection failed: ${notice.message || "Please try again."}`);
            }, 0);
        }
    }

    async function render() {
        const area = document.getElementById("accountArea");
        if (!area) return;

        // Clean callback parameters before any asynchronous work.
        const callbackNotice = consumeLinkedInNotice();

        const session = getSession();
        if (!session || !session.email) {
            window.location.replace("index.html");
            return;
        }

        const name = String(session.name || session.email.split("@")[0] || "User").trim();
        const email = String(session.email || "").trim();
        const label = session.demo ? "Demo account" : "Signed in";
        const linkedIn = await getLinkedInStatus();

        area.innerHTML = `
            <div class="account-menu" id="accountMenu">
                <button class="account-trigger" id="accountTrigger" type="button" aria-expanded="false" aria-controls="accountDropdown">
                    <span class="account-avatar">${escapeHTML(initials(name, email))}</span>
                    <span class="account-copy"><strong>${escapeHTML(name)}</strong><small>${escapeHTML(label)}</small></span>
                    <span class="account-chevron">⌄</span>
                </button>
                <div class="account-dropdown" id="accountDropdown" hidden>
                    <div class="account-dropdown-head">
                        <span class="account-avatar large">${escapeHTML(initials(name, email))}</span>
                        <div><strong>${escapeHTML(name)}</strong><small>${escapeHTML(email)}</small></div>
                    </div>
                    <div class="account-divider"></div>
                    <div class="linkedin-account-status ${linkedIn.connected ? "connected" : ""}">
                        <div><strong>LinkedIn</strong><small>${linkedIn.connected ? "Profile connected and verified" : "Not connected"}</small></div>
                        ${linkedIn.connected ? '<span class="linkedin-check">✓</span>' : '<button class="linkedin-connect-btn" id="connectLinkedIn" type="button">Connect</button>'}
                    </div>
                    <div class="account-divider"></div>
                    <button class="logout-btn" id="logoutBtn" type="button">Log out</button>
                </div>
            </div>`;

        const trigger = document.getElementById("accountTrigger");
        const dropdown = document.getElementById("accountDropdown");
        const logout = document.getElementById("logoutBtn");
        const connect = document.getElementById("connectLinkedIn");

        trigger.addEventListener("click", () => {
            const open = dropdown.hidden;
            dropdown.hidden = !open;
            trigger.setAttribute("aria-expanded", String(open));
        });

        document.addEventListener("click", event => {
            if (!document.getElementById("accountMenu")?.contains(event.target)) {
                dropdown.hidden = true;
                trigger.setAttribute("aria-expanded", "false");
            }
        });

        if (connect) {
            connect.addEventListener("click", () => {
                connect.disabled = true;
                connect.textContent = "Connecting...";
                window.location.assign("/api/linkedin/login");
            });
        }

        logout.addEventListener("click", () => {
            sessionStorage.removeItem(SESSION_KEY);
            sessionStorage.removeItem("goResume.demo");
            sessionStorage.removeItem(LINKEDIN_NOTICE_KEY);
            window.location.replace("index.html");
        });

        showLinkedInNotice(callbackNotice || takeLinkedInNotice(), linkedIn);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
    else render();
})();
