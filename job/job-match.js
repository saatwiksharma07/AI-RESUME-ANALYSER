// GO RESUME - JOB MATCH ENGINE ENTRYPOINT V19
// V2.5 remains the visible renderer; the Evidence Bridge reconciles its
// displayed result with the Unified Evidence Engine once analysis completes.
(function () {
    "use strict";
    const existing = document.querySelector('script[data-go-resume-job-match-v19="true"]');
    if (existing) return;
    const load = (src, attr) => new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = src;
        script.async = false;
        script.dataset[attr] = "true";
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });
    (async () => {
        try {
            await load("../job/job-match-v8.js?v=8", "goResumeJobMatchV8");
            await load("../job/job-match-requirements.js?v=2", "goResumeJobRequirements");
            await load("../job/job-match-fixes.js?v=9", "goResumeJobMatchFixes");
            await load("../job/job-match-intelligence-v2-fixed.js?v=14", "goResumeJobMatchIntelligenceV26");
            await load("../job/job-match-ui-cleanup.js?v=5", "goResumeJobMatchUICleanup");
            await load("../job/job-match-evidence-v11.js?v=12", "goResumeJobMatchEvidenceV11");
            console.info("GO RESUME Job Match V18 loaded: V2.6 renderer + Unified Evidence Engine bridge.");
        } catch (error) {
            console.error("GO RESUME Job Match could not be loaded.", error);
        }
    })();
})();
