// ============================================
// GO RESUME — LINKEDIN EVIDENCE REPORT UI V3
// ============================================
// Candidate/reviewer mode is real evidence mode: a connected reviewer
// LinkedIn account is scored as authenticated external evidence and is
// explicitly NOT presented as the candidate's identity.

(function installLinkedInReportUI() {
    function escapeHTML(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/\"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function render() {
        const report = document.getElementById("goResumeAnalysisReport");
        const result = window.latestATSResult;
        if (!report || !result || !report.classList.contains("visible")) return;

        const existing = document.getElementById("goResumeLinkedInEvidence");
        if (existing) existing.remove();

        const analysis = result.linkedinAnalysis || {};
        const checks = Array.isArray(analysis.checks) ? analysis.checks : [];
        const score = Math.max(0, Math.min(10, Number(analysis.score) || 0));
        const verified = analysis.verified === true;
        const reviewerMode = analysis.mode === "candidate" || result.linkedinAnalysisMode === "candidate";
        const badge = reviewerMode
            ? (verified ? "● Reviewer evidence verified" : "● Reviewer evidence unavailable")
            : (verified ? "● Identity verified" : "● Not verified");
        const description = reviewerMode
            ? "The connected LinkedIn account is being used as authenticated reviewer/source evidence. It is not treated as the candidate's identity."
            : (verified
                ? "Based on authenticated LinkedIn identity evidence collected before the final report."
                : "No authenticated LinkedIn evidence was available for this analysis.");

        const section = document.createElement("div");
        section.id = "goResumeLinkedInEvidence";
        section.className = "gr-section";
        section.innerHTML = `
            <div class="gr-section-head">
                <h3>LinkedIn Evidence</h3>
                <span class="gr-live-badge" style="${verified ? "" : "background:rgba(251,191,36,.10);border-color:rgba(251,191,36,.20);color:#f6cf70"}">${badge}</span>
            </div>
            <div class="gr-panel">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:18px;margin-bottom:16px">
                    <div>
                        <strong style="font-size:18px">LinkedIn Evidence Score</strong>
                        <p class="gr-empty" style="margin-top:5px">${escapeHTML(description)}</p>
                    </div>
                    <strong style="font-size:28px;white-space:nowrap">${score}/10</strong>
                </div>
                ${checks.length ? `<div style="display:grid;gap:8px">${checks.map(check => `
                    <div style="display:flex;justify-content:space-between;gap:14px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,.035)">
                        <span style="font-size:12px;opacity:.82">${check.verified ? "✓" : "○"} ${escapeHTML(check.label)}</span>
                        <strong style="font-size:12px">${Number(check.points) || 0} pt</strong>
                    </div>`).join("")}</div>` : ""}
                ${(analysis.feedback || []).length ? `<ul class="gr-list" style="margin-top:13px">${analysis.feedback.slice(0,5).map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul>` : ""}
            </div>`;

        report.appendChild(section);
    }

    const observer = new MutationObserver(() => {
        if (window.latestATSResult) render();
    });

    function init() {
        const report = document.getElementById("goResumeAnalysisReport");
        if (report) observer.observe(report, { childList: true, subtree: false, attributes: true, attributeFilter: ["class"] });
        render();
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();

    window.renderLinkedInEvidenceReport = render;
})();
