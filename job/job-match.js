// GO RESUME - JOB MATCH ENGINE ENTRYPOINT V8
// Keeps the existing page script path stable while loading the latest matcher.
(function () {
    "use strict";
    const existing = document.querySelector('script[data-go-resume-job-match-v8="true"]');
    if (existing) return;
    const script = document.createElement("script");
    script.src = "../job/job-match-v8.js?v=1";
    script.async = false;
    script.dataset.goResumeJobMatchV8 = "true";
    script.onload = () => {
        const fixes = document.createElement("script");
        fixes.src = "../job/job-match-fixes.js?v=2";
        fixes.async = false;
        document.head.appendChild(fixes);
    };
    script.onerror = () => console.error("GO RESUME Job Match V8 could not be loaded.");
    document.head.appendChild(script);
})();
