// GO RESUME — JOB MATCH UI CLEANUP V2
// Keep ONLY Job Match Intelligence V2.2 visible.
// The legacy V8 job-match result is hidden after a real Job Match run.
// V2.2 is never rendered merely because a JD is typed/pasted.
(function () {
  "use strict";

  function hideLegacyResult() {
    const root = document.getElementById("jobMatchResult");
    if (!root) return;

    // V2.2 is rendered outside this element, so hiding the legacy root
    // removes the duplicate V8 score/requirements/recommendations while
    // leaving the Intelligence panel untouched.
    root.style.display = "none";
    root.setAttribute("aria-hidden", "true");
    root.dataset.goResumeLegacyHidden = "true";
  }

  function removeV22() {
    const panel = document.getElementById("jobMatchV2");
    if (panel) panel.remove();
  }

  function bind() {
    const button = document.getElementById("jobMatchBtn");
    if (button && button.dataset.jobMatchCleanupV2 !== "true") {
      button.dataset.jobMatchCleanupV2 = "true";
      button.addEventListener("click", function () {
        // V8 creates the legacy result first. Hide it shortly after the
        // click, while V2.2 renders its own independent panel.
        [0, 100, 300, 700, 1200, 2000].forEach(function (delay) {
          setTimeout(hideLegacyResult, delay);
        });
      });
    }

    const input = document.getElementById("jobDescriptionInput");
    if (input && input.dataset.jobMatchCleanupInputV2 !== "true") {
      input.dataset.jobMatchCleanupInputV2 = "true";
      input.addEventListener("input", function () {
        // Starting a new JD invalidates the previous intelligence result.
        // Do NOT calculate/render V2.2 here.
        removeV22();
        const root = document.getElementById("jobMatchResult");
        if (root) {
          root.style.display = "";
          root.removeAttribute("aria-hidden");
          root.dataset.goResumeLegacyHidden = "";
        }
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bind);
  } else {
    bind();
  }

  setTimeout(bind, 300);
  setTimeout(bind, 1000);
})();
