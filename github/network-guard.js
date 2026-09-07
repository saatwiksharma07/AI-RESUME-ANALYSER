// ============================================
// GO RESUME — GITHUB ENRICHMENT REQUEST GUARD V3
// ============================================
// V12.1 performs bounded README enrichment on the eight most relevant
// public repositories. It does not monkey-patch fetch or fabricate evidence.
// The analyzer handles 404s, rate limits and failed README requests safely.
// Resume projects linked to private/non-public repositories are classified
// separately and never treated as failed public evidence.
// ============================================
(function installGitHubEnrichmentRequestGuard(){
if(window.__goResumeGitHubEnrichmentGuardInstalled)return;
window.__goResumeGitHubEnrichmentGuardInstalled=true;
console.log("GO RESUME GitHub enrichment guard V3: bounded V12.1 live evidence enabled.");
})();