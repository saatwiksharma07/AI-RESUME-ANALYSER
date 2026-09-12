// GO RESUME - JOB MATCH ENGINE ENTRYPOINT V15
// V2.3 is the only visible Job Match result. Legacy V8 calculates in background.
(function () {
    "use strict";
    const existing = document.querySelector('script[data-go-resume-job-match-v15="true"]');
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
            await load("../job/job-match-v8.js?v=6", "goResumeJobMatchV8");
            await load("../job/job-match-fixes.js?v=7", "goResumeJobMatchFixes");
            await load("../job/job-match-intelligence-v2-fixed.js?v=6", "goResumeJobMatchIntelligenceV23");
            await load("../job/job-match-ui-cleanup.js?v=4", "goResumeJobMatchUICleanup");
            console.info("GO RESUME Job Match V15 loaded: V2.3 is the only visible result.");
        } catch (error) {
            console.error("GO RESUME Job Match could not be loaded.", error);
        }
    })();
})();
