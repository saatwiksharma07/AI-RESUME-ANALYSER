// Print / Save as PDF: entirely browser-side. No resume data sent anywhere.
// Includes the completed ATS report plus an available Job Match and AI plan.
(function installReportExport() {
  "use strict";
  const PRINT_ID = "goResumePrintRoot";
  const STYLE_ID = "goResumePrintStyles";
  const ACTION_CLASS = "go-resume-print-btn";

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .go-resume-print-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;margin:0 0 18px;padding:11px 18px;border:1px solid #8baaff;border-radius:10px;background:#172a49;color:#fff;font:600 13px Arial,sans-serif;cursor:pointer}
      .go-resume-print-btn:hover,.go-resume-print-btn:focus-visible{background:#254173;outline:2px solid #8baaff;outline-offset:2px}
      #goResumePrintRoot{display:none}
      @media print {
        @page{size:A4;margin:12mm}
        html,body{background:white!important;color:#151827!important;height:auto!important;overflow:visible!important}
        body>*:not(#goResumePrintRoot){display:none!important}
        #goResumePrintRoot{display:block!important;position:static!important;width:100%!important;max-width:none!important;margin:0!important;padding:0!important;font:11pt/1.45 Arial,sans-serif!important;color:#151827!important}
        #goResumePrintRoot *{color:#151827!important;background:transparent!important;box-shadow:none!important;text-shadow:none!important;border-color:#d4d8df!important;animation:none!important}
        #goResumePrintRoot .gr-title{font-size:22pt!important}
        #goResumePrintRoot .gr-top{display:block!important}
        #goResumePrintRoot .gr-score-pair{display:grid!important;grid-template-columns:1fr 1fr!important;min-width:0!important}
        #goResumePrintRoot .gr-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important}
        #goResumePrintRoot .gr-metrics{grid-template-columns:repeat(3,minmax(0,1fr))!important}
        #goResumePrintRoot .gr-bottom,#goResumePrintRoot .ga-grid{display:block!important}
        #goResumePrintRoot .gr-panel,#goResumePrintRoot .ga-card,#goResumePrintRoot .gr-card{margin:8px 0!important;break-inside:avoid}
        #goResumePrintRoot h1,#goResumePrintRoot h2,#goResumePrintRoot h3{break-after:avoid}
        #goResumePrintRoot .gr-bar{border:1px solid #bcc3ce!important}
        #goResumePrintRoot .gr-bar-fill{background:#707989!important}
        #goResumePrintRoot button,#goResumePrintRoot .ga-btn,#goResumePrintRoot .jv-actions{display:none!important}
        #goResumePrintRoot a{text-decoration:underline!important}
        #goResumePrintRoot .print-note{border-top:1px solid #bec4cb!important;margin-top:24px;padding-top:8px;font-size:9pt}
      }
    `;
    document.head.appendChild(style);
  }

  function printReport() {
    const report = document.getElementById("goResumeAnalysisReport");
    if (!report?.classList?.contains("visible") || !report.textContent?.trim()) return false;
    ensureStyles();
    let printRoot = document.getElementById(PRINT_ID);
    if (!printRoot) {
      printRoot = document.createElement("section");
      printRoot.id = PRINT_ID;
      document.body.appendChild(printRoot);
    }
    // Build the snapshot only on demand, clear after the print dialog closes.
    printRoot.replaceChildren();
    const title = document.createElement("h1");
    title.textContent = "GO RESUME — Analysis Report";
    printRoot.appendChild(title);
    const reportCopy = report.cloneNode(true);
    reportCopy.id = "goResumePrintReport";
    printRoot.appendChild(reportCopy);

    const jobMatch = document.getElementById("jobMatchV2");
    if (window.latestJobMatchResult && jobMatch?.textContent?.trim()) {
      const heading = document.createElement("h2");
      heading.textContent = "Target Job Match";
      printRoot.appendChild(heading);
      const jobCopy = jobMatch.cloneNode(true);
      jobCopy.id = "goResumePrintJobMatch";
      printRoot.appendChild(jobCopy);
    }

    const aiPanel = document.getElementById("goResumeAICoach");
    if (aiPanel?.classList?.contains("visible") && aiPanel.querySelector("#gaContent .ga-card")) {
      const heading = document.createElement("h2");
      heading.textContent = "Gemini Career Coach";
      printRoot.appendChild(heading);
      const coachCopy = aiPanel.cloneNode(true);
      coachCopy.id = "goResumePrintAICoach";
      printRoot.appendChild(coachCopy);
    }

    const disclaimer = document.createElement("p");
    disclaimer.className = "print-note";
    disclaimer.textContent = "GO RESUME scores are heuristic guidance, not an employer ATS acceptance score or hiring probability. Verify every AI suggestion before using it in an application.";
    printRoot.appendChild(disclaimer);

    window.print();
    return true;
  }

  function addAction() {
    const report = document.getElementById("goResumeAnalysisReport");
    if (!report || report.querySelector("." + ACTION_CLASS)) return;
    ensureStyles();
    const button = document.createElement("button");
    button.type = "button";
    button.className = ACTION_CLASS;
    button.textContent = "Print / Save as PDF";
    button.setAttribute("aria-label", "Print your report or save it as a PDF");
    button.addEventListener("click", printReport);
    report.insertBefore(button, report.firstChild);
  }

  window.addEventListener("goResume:analysis-complete", addAction);
  window.addEventListener("afterprint", () => {
    const root = document.getElementById(PRINT_ID);
    if (root) root.replaceChildren();
  });
  window.goResumePrintAnalysisReport = printReport;
})();
