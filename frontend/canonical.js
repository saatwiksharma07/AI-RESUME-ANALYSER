// GO RESUME — keep browser sessions on the stable production origin.
// Vercel preview/deployment URLs change and their HttpOnly cookies are scoped
// to that hostname, so OAuth/authentication must use one canonical origin.
(async function enforceCanonicalOrigin() {
    try {
        const response = await fetch("/api/app-url", {
            credentials: "same-origin",
            cache: "no-store",
            headers: { Accept: "application/json" }
        });
        if (!response.ok) return;
        const data = await response.json();
        const origin = String(data?.origin || "").replace(/\/$/, "");
        if (!origin || origin === window.location.origin) return;

        const target = `${origin}${window.location.pathname}${window.location.search}${window.location.hash}`;
        window.location.replace(target);
    } catch (_) {
        // Never block the application if the canonical-origin helper is unavailable.
    }
})();
