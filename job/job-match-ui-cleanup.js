// GO RESUME — JOB MATCH UI CLEANUP V2
// Keep ONLY Job Match Intelligence V2.2 visible.
// The legacy V8 result is hidden after a real Job Match click.
// Typing/pasting a new JD only clears stale V2.2 output; it never renders it.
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
    const button = document.getElementById("jobMatchBtn");
    if (button && button.dataset.jobMatchCleanupV2 !== "true") {
      button.dataset.jobMatchCleanupV2 = "true";
      button.addEventListener("click", function () {
        // The stable V8 engine calculates first; hide its visible output.
        [0, 100, 300, 700, 1200, 2000].forEach(function (delay) {
          setTimeout(hideLegacyResult, delay);
        });
      });
    }

    const input = document.getElementById("jobDescriptionInput");
    if (input && input.dataset.jobMatchCleanupInputV2 !== "true") {
      input.dataset.jobMatchCleanupInputV2 = "true";
      input.addEventListener("input", function () {
        // A new JD means the previous result is stale. Wait for the user to
        // explicitly click Analyze Job Match before creating a new V2.2 panel.
        clearV22();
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
