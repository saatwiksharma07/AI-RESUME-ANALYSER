// GO RESUME - JOB MATCH ENGINE ENTRYPOINT
// Keeps the existing page script path stable while loading the latest matcher.
(function () {
    "use strict";
    const existing = document.querySelector('script[data-go-resume-job-match-v7="true"]');
    if (existing) return;
    const script = document.createElement("script");
    script.src = "../job/job-match-v7.js?v=1";
    script.async = false;
    script.dataset.goResumeJobMatchV7 = "true";
    script.onerror = () => console.error("GO RESUME Job Match V7 could not be loaded.");
    document.head.appendChild(script);
})();
