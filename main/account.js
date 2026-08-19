// ============================================
// GO RESUME — ACCOUNT UI
// ============================================

(function initAccountUI() {
    const SESSION_KEY = "goResume.session";

    function getSession() {
        try {
            return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
        } catch (_) {
            return null;
        }
    }

    function initials(name, email) {
        const source = String(name || email || "U").trim();
        const parts = source.split(/\s+/).filter(Boolean);
        if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
        return source.slice(0, 2).toUpperCase();
    }

    function escapeHTML(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function render() {
        const area = document.getElementById("accountArea");
        if (!area) return;

        const session = getSession();
        if (!session || !session.email) {
            window.location.replace("index.html");
            return;
        }

        const name = String(session.name || session.email.split("@")[0] || "User").trim();
        const email = String(session.email || "").trim();
        const label = session.demo ? "Demo account" : "Signed in";

        area.innerHTML = `
            <div class="account-menu" id="accountMenu">
                <button class="account-trigger" id="accountTrigger" type="button" aria-expanded="false" aria-controls="accountDropdown">
                    <span class="account-avatar">${escapeHTML(initials(name, email))}</span>
                    <span class="account-copy">
                        <strong>${escapeHTML(name)}</strong>
                        <small>${escapeHTML(label)}</small>
                    </span>
                    <span class="account-chevron">⌄</span>
                </button>
                <div class="account-dropdown" id="accountDropdown" hidden>
                    <div class="account-dropdown-head">
                        <span class="account-avatar large">${escapeHTML(initials(name, email))}</span>
                        <div>
                            <strong>${escapeHTML(name)}</strong>
                            <small>${escapeHTML(email)}</small>
                        </div>
                    </div>
                    <div class="account-divider"></div>
                    <button class="logout-btn" id="logoutBtn" type="button">Log out</button>
                </div>
            </div>
        `;

        const trigger = document.getElementById("accountTrigger");
        const dropdown = document.getElementById("accountDropdown");
        const logout = document.getElementById("logoutBtn");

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

        logout.addEventListener("click", () => {
            sessionStorage.removeItem(SESSION_KEY);
            sessionStorage.removeItem("goResume.demo");
            window.location.replace("index.html");
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", render);
    } else {
        render();
    }
})();
