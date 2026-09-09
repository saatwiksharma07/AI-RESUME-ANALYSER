// GO RESUME — JOB MATCH ENGINE ENTRYPOINT V9
// Loads the stable V8 matcher, normalization fixes, then Job Match Intelligence V2.
(function () {
    "use strict";
    const existing = document.querySelector('script[data-go-resume-job-match-v9="true"]');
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
            await load("../job/job-match-v8.js?v=2", "goResumeJobMatchV8");
            await load("../job/job-match-fixes.js?v=3", "goResumeJobMatchFixes");
            await load("../job/job-match-v2.js?v=1", "goResumeJobMatchV2");
            console.info("GO RESUME Job Match V9 + Intelligence V2 loaded.");
        } catch (error) {
            console.error("GO RESUME Job Match could not be loaded.", error);
        }
    })();
})();
