// GO RESUME — JOB MATCH UI CLEANUP V3
// ONLY Job Match Intelligence V2.2 is visible.
// Legacy V8 output is permanently hidden from the user.
// V2.2 is created only after the user clicks Analyze Job Match.
(function () {
  "use strict";

  function hideLegacyResult() {
    const root = document.getElementById("jobMatchResult");
    if (!root) return;
    root.style.display = "none";
    root.setAttribute("aria-hidden", "true");
    root.dataset.goResumeLegacyHidden = "true";
  }

  function clearV22() {
    const panel = document.getElementById("jobMatchV2");
    if (panel) panel.remove();
  }

  function bind() {
    // Hide the legacy V8 result immediately, including before the first click.
    // This prevents the old renderer from flashing or remaining visible.
    hideLegacyResult();

    const button = document.getElementById("jobMatchBtn");
    if (button && button.dataset.jobMatchCleanupV3 !== "true") {
      button.dataset.jobMatchCleanupV3 = "true";
      button.addEventListener("click", function () {
        // V8 may render asynchronously; keep its container hidden throughout.
        [0, 50, 100, 250, 500, 1000, 2000].forEach(function (delay) {
          setTimeout(hideLegacyResult, delay);
        });
      });
    }

    const input = document.getElementById("jobDescriptionInput");
    if (input && input.dataset.jobMatchCleanupInputV3 !== "true") {
      input.dataset.jobMatchCleanupInputV3 = "true";
      input.addEventListener("input", function () {
        // A new JD invalidates the previous V2.2 result. Do NOT restore V8.
        clearV22();
        hideLegacyResult();
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bind);
  } else {
    bind();
  }

  // job-ui.js creates the Job Match controls dynamically, so retry after it loads.
  [100, 300, 700, 1200, 2000].forEach(function (delay) {
    setTimeout(bind, delay);
  });
})();
