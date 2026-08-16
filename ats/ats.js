// ============================================
// ATS COMPATIBILITY LOADER
// ============================================
//
// The scoring engine now lives in scoring.js.
// This file is kept as a lightweight compatibility
// layer and connects the live GitHub analyzer.
// ============================================

(function loadGitHubBridge() {

    const script = document.createElement("script");

    script.src = "../github/bridge.js";
    script.async = false;

    script.onload = () => {
        console.log("GitHub scoring bridge loaded.");
    };

    script.onerror = () => {
        console.warn("GitHub scoring bridge could not be loaded.");
    };

    document.head.appendChild(script);

})();
