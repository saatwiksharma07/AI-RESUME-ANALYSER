// GO RESUME — JOB MATCH UI CLEANUP
// Keeps the stable V8 technical match details and the richer Intelligence V2.2 panel,
// while removing the redundant legacy "What to improve" block from the V8 result.
(function () {
  "use strict";

  function removeLegacyImprovementBlock() {
    const root = document.getElementById("jobMatchResult");
    if (!root) return;

    const headings = root.querySelectorAll("h1,h2,h3,h4,h5,h6,strong,b,div,span,p");
    headings.forEach((node) => {
      if (node.dataset.goResumeCleanup === "true") return;
      const label = String(node.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      if (label !== "what to improve") return;

      let block = node.parentElement;
      if (!block || block === root) return;

      // Prefer the nearest standalone card/section. Do not touch the V2.2 panel.
      const v22 = document.getElementById("jobMatchV2");
      if (v22 && v22.contains(block)) return;

      block.style.display = "none";
      block.dataset.goResumeCleanup = "true";
    });
  }

  function start() {
    removeLegacyImprovementBlock();
    [100, 350, 800, 1500, 2500].forEach((delay) => {
      setTimeout(removeLegacyImprovementBlock, delay);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }

  const observer = new MutationObserver(() => removeLegacyImprovementBlock());
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
