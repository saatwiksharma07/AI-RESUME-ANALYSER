// GO RESUME - JOB MATCH ENGINE ENTRYPOINT V14
// Single visible Job Match experience:
// 1) V8 calculates the matching data in the background.
// 2) V8's legacy result container is permanently hidden.
// 3) V2.2 is the ONLY visible Job Match result.
// 4) V2.2 is rendered ONLY after the user clicks Analyze Job Match.
(function () {
    "use strict";

    const existing = document.querySelector('script[data-go-resume-job-match-v14="true"]');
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
            await load("../job/job-match-v8.js?v=5", "goResumeJobMatchV8");
            await load("../job/job-match-fixes.js?v=6", "goResumeJobMatchFixes");
            await load("../job/job-match-intelligence-v2-fixed.js?v=5", "goResumeJobMatchIntelligenceV22");
            await load("../job/job-match-ui-cleanup.js?v=3", "goResumeJobMatchUICleanup");
            console.info("GO RESUME Job Match V14 loaded: V2.2 is the only visible result and is click-triggered.");
        } catch (error) {
            console.error("GO RESUME Job Match could not be loaded.", error);
        }
    })();
})();
