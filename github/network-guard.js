// ============================================
// GO RESUME — GITHUB ENRICHMENT REQUEST GUARD V2
// ============================================
// V8 performs only a bounded enrichment of up to three relevant repositories.
// Do not monkey-patch fetch: returning fake empty README/language responses
// makes real GitHub evidence disappear and artificially lowers the score.
// The analyzer itself handles timeouts, 404s, and rate limits safely.
// ============================================

(function installGitHubEnrichmentRequestGuard() {
    if (window.__goResumeGitHubEnrichmentGuardInstalled) return;
    window.__goResumeGitHubEnrichmentGuardInstalled = true;
    console.log("GO RESUME GitHub enrichment guard V2: bounded live evidence enabled.");
})();
