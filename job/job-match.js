// GO RESUME - JOB MATCH ENGINE ENTRYPOINT V10
// Loads V8 matcher, normalization fixes, then robust Job Match Intelligence V2.1.
(function () {
    "use strict";
    const existing = document.querySelector('script[data-go-resume-job-match-v10="true"]');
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
            await load("../job/job-match-v8.js?v=3", "goResumeJobMatchV8");
            await load("../job/job-match-fixes.js?v=4", "goResumeJobMatchFixes");
            await load("../job/job-match-intelligence-v2.js?v=1", "goResumeJobMatchIntelligenceV21");
            console.info("GO RESUME Job Match V10 + Intelligence V2.1 loaded.");
        } catch (error) {
            console.error("GO RESUME Job Match could not be loaded.", error);
        }
    })();
})();
