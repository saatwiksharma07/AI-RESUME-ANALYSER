// GO RESUME - JOB MATCH ENGINE ENTRYPOINT V12
// Loads the stable V8 matcher, normalization fixes, Intelligence V2.2,
// then removes the redundant legacy "What to improve" block.
(function () {
    "use strict";

    const existing = document.querySelector('script[data-go-resume-job-match-v12="true"]');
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
            await load("../job/job-match-v8.js?v=4", "goResumeJobMatchV8");
            await load("../job/job-match-fixes.js?v=5", "goResumeJobMatchFixes");
            await load("../job/job-match-intelligence-v2-fixed.js?v=3", "goResumeJobMatchIntelligenceV22");
            await load("../job/job-match-ui-cleanup.js?v=1", "goResumeJobMatchUICleanup");
            console.info("GO RESUME Job Match V12 + Intelligence V2.2 + UI cleanup loaded.");
        } catch (error) {
            console.error("GO RESUME Job Match could not be loaded.", error);
        }
    })();
})();
