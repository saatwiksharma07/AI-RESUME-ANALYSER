// ============================================
// GO RESUME — ATS SCORING COMPATIBILITY ENTRYPOINT
// ============================================
// V6 is the active scoring engine. This legacy filename is kept because
// older pages still reference it, but it intentionally does not declare a
// second scoring engine. The previous V5 implementation declared the same
// global profile-policy constant as V6, which caused V6 to fail with a
// duplicate-identifier SyntaxError and left the report with an ATS score of 0.
// ============================================

window.goResumeLegacyScoringLoaderReady = true;
console.log("GO RESUME legacy scoring compatibility entrypoint ready; V6 owns ATS scoring.");
