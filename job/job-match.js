// GO RESUME - JOB MATCH ENGINE ENTRYPOINT V13
// Single visible Job Match experience:
// 1) V8 calculates the legacy data in the background.
// 2) V2.2 is the ONLY visible result panel.
// 3) UI cleanup hides the redundant V8 result.
// 4) V2.2 never renders while the user is merely typing/pasting a JD.
(function () {
    "use strict";

    const existing = document.querySelector('script[data-go-resume-job-match-v13="true"]');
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
            await load("../job/job-match-intelligence-v2-fixed.js?v=4", "goResumeJobMatchIntelligenceV22");
            await load("../job/job-match-ui-cleanup.js?v=2", "goResumeJobMatchUICleanup");
            console.info("GO RESUME Job Match V13 loaded: V2.2 is the only visible result.");
        } catch (error) {
            console.error("GO RESUME Job Match could not be loaded.", error);
        }
    })();
})();
