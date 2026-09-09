// GO RESUME - JOB MATCH ENGINE ENTRYPOINT V11
// Loads the stable V8 matcher, normalization fixes, then the robust Intelligence V2.2 layer.
(function () {
    "use strict";
    const existing = document.querySelector('script[data-go-resume-job-match-v11="true"]');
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
            await load("../job/job-match-intelligence-v2-fixed.js?v=2", "goResumeJobMatchIntelligenceV22");
            console.info("GO RESUME Job Match V11 + Intelligence V2.2 loaded.");
        } catch (error) {
            console.error("GO RESUME Job Match could not be loaded.", error);
        }
    })();
})();
