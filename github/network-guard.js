// ============================================
// GO RESUME — GITHUB ENRICHMENT REQUEST GUARD
// ============================================
// analyzer-v6 already receives repository metadata from GitHub's public
// profile/repository endpoints. README and per-repository language enrichment
// are optional and can trigger noisy 404/403 browser console errors for empty,
// renamed, unavailable, or rate-limited repositories.
//
// Keep the live profile/repository analysis intact while treating those optional
// enrichment endpoints as unavailable evidence instead of making extra network
// requests that can fail visibly in the browser console.
// ============================================

(function installGitHubEnrichmentRequestGuard() {
    if (window.__goResumeGitHubEnrichmentGuardInstalled) return;
    window.__goResumeGitHubEnrichmentGuardInstalled = true;

    const originalFetch = window.fetch.bind(window);

    function requestUrl(input) {
        try {
            if (typeof input === "string") return new URL(input, window.location.href);
            if (input && input.url) return new URL(input.url, window.location.href);
        } catch (_) {}
        return null;
    }

    function optionalGitHubEnrichment(url) {
        if (!url || url.hostname !== "api.github.com") return null;
        const path = url.pathname || "";
        if (/^\/repos\/[^/]+\/[^/]+\/contents(?:\/.*)?$/.test(path)) return [];
        if (/^\/repos\/[^/]+\/[^/]+\/languages$/.test(path)) return {};
        return null;
    }

    window.fetch = function guardedGitHubFetch(input, init) {
        const fallback = optionalGitHubEnrichment(requestUrl(input));
        if (fallback !== null) {
            return Promise.resolve(new Response(JSON.stringify(fallback), {
                status: 200,
                headers: { "Content-Type": "application/json" }
            }));
        }
        return originalFetch(input, init);
    };
})();
