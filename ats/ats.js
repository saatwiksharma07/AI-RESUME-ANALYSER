// ============================================
// GO RESUME — ATS COMPATIBILITY LOADER
// ============================================
// The active ATS scoring engine is scoring-v6.js and the external evidence
// orchestrator is loaded explicitly by frontend/home.html. This file remains
// as a stable compatibility entrypoint and intentionally does not inject a
// second copy of the bridge script.
// ============================================

window.goResumeATSLoaderReady = true;
console.log("GO RESUME ATS compatibility loader ready.");
