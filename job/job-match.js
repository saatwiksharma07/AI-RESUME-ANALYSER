// GO RESUME - JOB MATCH ENGINE ENTRYPOINT
// Loads the current engine implementation while preserving the existing page script path.
(function () {
    "use strict";
    const existing = document.querySelector('script[data-go-resume-job-match-v4="true"]');
    if (existing) return;
    const script = document.createElement("script");
    script.src = "../job/job-match-v4.js?v=1";
    script.async = false;
    script.dataset.goResumeJobMatchV4 = "true";
    script.onerror = () => console.error("GO RESUME Job Match V4 could not be loaded.");
    document.head.appendChild(script);
})();
