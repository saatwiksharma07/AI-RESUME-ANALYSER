// GO RESUME - JOB MATCH ENGINE ENTRYPOINT
// Loads the latest explainable job matching engine while preserving the existing page script path.
(function () {
    "use strict";
    const existing = document.querySelector('script[data-go-resume-job-match-v5="true"]');
    if (existing) return;
    const script = document.createElement("script");
    script.src = "../job/job-match-v5.js?v=1";
    script.async = false;
    script.dataset.goResumeJobMatchV5 = "true";
    script.onerror = () => console.error("GO RESUME Job Match V5 could not be loaded.");
    document.head.appendChild(script);
})();
