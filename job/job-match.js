// GO RESUME - JOB MATCH ENGINE ENTRYPOINT
// Keeps the existing page script path stable while loading the latest matcher.
(function () {
    "use strict";
    const existing = document.querySelector('script[data-go-resume-job-match-v6="true"]');
    if (existing) return;
    const script = document.createElement("script");
    script.src = "../job/job-match-v6.js?v=1";
    script.async = false;
    script.dataset.goResumeJobMatchV6 = "true";
    script.onerror = () => console.error("GO RESUME Job Match V6 could not be loaded.");
    document.head.appendChild(script);
})();
