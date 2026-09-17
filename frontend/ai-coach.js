// GO RESUME — on-demand Gemini career coach UI
(function installAICoach() {
  "use strict";
  const PANEL_ID = "goResumeAICoach";
  let currentResult = null;
  let generatedForFingerprint = "";
  const escapeHTML = value => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#039;");

  function ensureStyles() {
    if (document.getElementById("goResumeAICoachStyles")) return;
    const style = document.createElement("style");
    style.id = "goResumeAICoachStyles";
    style.textContent = `
      #${PANEL_ID}{width:min(1180px,calc(100% - 40px));margin:20px auto 42px;padding:28px;border:1px solid rgba(124,92,255,.22);border-radius:24px;background:linear-gradient(145deg,rgba(18,25,48,.96),rgba(10,16,30,.96));box-shadow:0 22px 70px rgba(0,0,0,.22);color:#fff;display:none;font-family:inherit}
      #${PANEL_ID}.visible{display:block}.ga-head{display:flex;align-items:center;justify-content:space-between;gap:18px}.ga-kicker{font-size:10px;letter-spacing:.18em;text-transform:uppercase;color:#9eb4ff}.ga-title{margin:5px 0 0;font-size:24px}.ga-note{margin:6px 0 0;font-size:12px;opacity:.58;line-height:1.5}.ga-btn{border:1px solid rgba(143,164,255,.35);background:linear-gradient(135deg,rgba(95,140,255,.20),rgba(124,92,255,.24));color:#fff;border-radius:12px;padding:11px 15px;font-weight:700;cursor:pointer;white-space:nowrap}.ga-btn:hover{transform:translateY(-1px);background:linear-gradient(135deg,rgba(95,140,255,.28),rgba(124,92,255,.32))}.ga-btn:disabled{opacity:.55;cursor:wait;transform:none}.ga-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:18px}.ga-card{padding:18px;border:1px solid rgba(255,255,255,.08);border-radius:17px;background:rgba(255,255,255,.035)}.ga-card h3{margin:0 0 11px;font-size:15px}.ga-list{margin:0;padding-left:18px}.ga-list li{font-size:12px;line-height:1.5;margin:7px 0;opacity:.78}.ga-summary{font-size:13px;line-height:1.65;opacity:.78;margin:0}.ga-rewrite{padding:13px;border-radius:12px;background:rgba(95,140,255,.07);border:1px solid rgba(95,140,255,.13);margin-top:9px}.ga-rewrite strong{display:block;font-size:11px;opacity:.55;text-transform:uppercase;letter-spacing:.06em;margin-bottom:5px}.ga-rewrite p{margin:0;font-size:12px;line-height:1.55}.ga-plan{display:grid;grid-template-columns:repeat(2,1fr);gap:9px}.ga-week{padding:12px;border-radius:12px;background:rgba(255,255,255,.035);font-size:12px;line-height:1.5}.ga-empty{font-size:12px;opacity:.55;margin:18px 0 0}.ga-status{margin-top:12px;font-size:11px;opacity:.5}.ga-disclaimer{margin-top:18px;padding-top:13px;border-top:1px solid rgba(255,255,255,.07);font-size:10px;opacity:.4;line-height:1.5}
      @media(max-width:700px){#${PANEL_ID}{width:calc(100% - 24px);padding:20px}.ga-head{align-items:flex-start;flex-direction:column}.ga-grid{grid-template-columns:1fr}.ga-plan{grid-template-columns:1fr}.ga-btn{width:100%}}
    `;
    document.head.appendChild(style);
  }

  function placePanel(panel) {
    const report = document.getElementById("goResumeAnalysisReport");
    if (report?.parentNode && panel.previousElementSibling !== report) report.parentNode.insertBefore(panel, report.nextSibling);
    else if (!report?.parentNode && !panel.parentNode) document.body.appendChild(panel);
  }

  function ensurePanel() {
    let panel = document.getElementById(PANEL_ID);
    if (panel) { placePanel(panel); return panel; }
    ensureStyles();
    panel = document.createElement("section");
    panel.id = PANEL_ID;
    panel.setAttribute("aria-label", "AI Career Coach");
    document.body.appendChild(panel);
    placePanel(panel);
    return panel;
  }

  function list(items, fallback) {
    const rows = Array.isArray(items) && items.length ? items : [fallback];
    return `<ul class="ga-list">${rows.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul>`;
  }

  function getEvidenceModel() {
    const engine = window.goResumeEvidence;
    if (!engine) return null;
    try {
      return engine.model || (typeof engine.build === "function" ? engine.build() : null);
    } catch (_) {
      return null;
    }
  }

  function getJobMatchSnapshot() {
    const result = window.latestJobMatchResult && typeof window.latestJobMatchResult === "object"
      ? window.latestJobMatchResult
      : null;
    const panel = document.getElementById("jobMatchV2");
    const intelligenceText = panel?.querySelector(".jv-score strong")?.textContent || "";
    const intelligenceMatchScore = Number.parseFloat(String(intelligenceText).replace(/[^0-9.]/g, ""));
    if (!result && !Number.isFinite(intelligenceMatchScore)) return null;
    return {
      score: Number(result?.score) || 0,
      evidenceAwareScore: Number(result?.evidenceAwareScore) || 0,
      evidenceMatchScore: Number(result?.evidenceMatchScore) || Number(result?.evidenceAwareScore) || Number(result?.score) || 0,
      intelligenceMatchScore: Number.isFinite(intelligenceMatchScore) ? intelligenceMatchScore : null,
      jobTitle: String(result?.jobTitle || "Target Job"),
      requiredSkills: Array.isArray(result?.requiredSkills) ? result.requiredSkills.slice(0, 50) : [],
      preferredSkills: Array.isArray(result?.preferredSkills) ? result.preferredSkills.slice(0, 50) : [],
      matchedSkills: Array.isArray(result?.matchedSkills) ? result.matchedSkills.slice(0, 50) : [],
      missingSkills: Array.isArray(result?.missingSkills) ? result.missingSkills.slice(0, 50) : [],
      breakdown: result?.breakdown && typeof result.breakdown === "object" ? result.breakdown : {}
    };
  }

  function fingerprint(result, evidence, jobMatch) {
    return JSON.stringify({
      evidenceVersion: evidence?.version || "",
      candidate: evidence?.candidate || {},
      derived: evidence?.derived || {},
      analysis: evidence?.analysis || {},
      skills: evidence?.evidence?.skills || [],
      experience: evidence?.evidence?.experience || [],
      projects: evidence?.evidence?.projects || [],
      externalEvidence: evidence?.externalEvidence || {},
      resumeScore: result?.resumeScore,
      careerProfileScore: result?.careerProfileScore,
      jobMatch
    });
  }

  function renderShell() {
    const panel = ensurePanel();
    panel.innerHTML = `<div class="ga-head"><div><div class="ga-kicker">✦ Gemini Career Coach</div><h2 class="ga-title">Turn your analysis into an action plan</h2><p class="ga-note">AI uses GO RESUME's Unified Evidence Engine as the source of truth. It does not invent achievements or skills.</p></div><button class="ga-btn" id="gaGenerate" type="button">Generate AI Coaching</button></div><div id="gaContent"></div>`;
    panel.classList.add("visible");
    panel.querySelector("#gaGenerate")?.addEventListener("click", generate);
  }

  function renderResult(data) {
    const coaching = data?.coaching || {};
    const panel = ensurePanel();
    const content = panel.querySelector("#gaContent");
    if (!content) return;
    const rewrites = Array.isArray(coaching.bulletRewrites) ? coaching.bulletRewrites.slice(0, 5) : [];
    const plan = Array.isArray(coaching.thirtyDayPlan) ? coaching.thirtyDayPlan : [];
    content.innerHTML = `
      <div class="ga-card" style="margin-top:18px"><h3>${escapeHTML(coaching.headline || "Your AI career assessment")}</h3><p class="ga-summary">${escapeHTML(coaching.executiveSummary || "")}</p></div>
      <div class="ga-grid">
        <div class="ga-card"><h3>What you're already doing well</h3>${list(coaching.strengths,"No clear strength signals were returned.")}</div>
        <div class="ga-card"><h3>Highest-priority fixes</h3>${list(coaching.priorityFixes,"No priority fixes were returned.")}</div>
        <div class="ga-card"><h3>AI-rewritten professional summary</h3><div class="ga-rewrite"><p>${escapeHTML(coaching.rewrittenSummary || "")}</p></div></div>
        <div class="ga-card"><h3>Skills worth developing next</h3>${list(coaching.skillGaps,"No additional skill gaps were identified.")}</div>
      </div>
      <div class="ga-card" style="margin-top:14px"><h3>Bullet improvements</h3>${rewrites.length ? rewrites.map(item => `<div class="ga-rewrite"><strong>Original</strong><p>${escapeHTML(item.original)}</p><strong style="margin-top:10px">Improved</strong><p>${escapeHTML(item.improved)}</p><strong style="margin-top:10px">Why</strong><p>${escapeHTML(item.why || item.reason || "")}</p></div>`).join("") : `<p class="ga-empty">No bullet rewrites were necessary.</p>`}</div>
      <div class="ga-card" style="margin-top:14px"><h3>30-day career plan</h3><div class="ga-plan">${(plan.length ? plan : ["Improve one high-priority resume area each week."]).map((item,index) => `<div class="ga-week"><strong>Step ${index + 1}</strong><br>${escapeHTML(item)}</div>`).join("")}</div></div>
      <div class="ga-status">Generated with ${escapeHTML(data?.model || "Gemini")} · based on Unified Evidence Engine ${escapeHTML(data?.evidenceVersion || "")}</div>
      <div class="ga-disclaimer">AI guidance is an assistive layer, not a guarantee of hiring outcomes. Verify every rewritten statement before using it in a real application.</div>`;
  }

  async function generate() {
    if (!currentResult) return;
    const button = document.getElementById("gaGenerate");
    if (!button) return;
    const evidence = getEvidenceModel();
    if (!evidence) {
      const content = document.getElementById("gaContent");
      if (content) content.innerHTML = `<p class="ga-empty">Unified resume evidence is still loading. Run the analysis again or try again in a moment.</p>`;
      return;
    }
    const jobMatch = getJobMatchSnapshot();
    const key = fingerprint(currentResult, evidence, jobMatch);
    if (generatedForFingerprint === key) return;
    button.disabled = true;
    button.textContent = "Generating...";
    const content = document.getElementById("gaContent");
    if (content) content.innerHTML = `<p class="ga-empty">Gemini is reviewing your unified evidence and building a practical career plan...</p>`;
    try {
      const analysis = jobMatch ? { ...currentResult, jobMatch } : currentResult;
      const response = await fetch("/api/ai/analyse", {method:"POST",credentials:"same-origin",headers:{"Accept":"application/json","Content-Type":"application/json"},body:JSON.stringify({evidence,analysis})});
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "AI coaching is unavailable.");
      generatedForFingerprint = key;
      renderResult(data);
      button.textContent = "AI Coaching Generated ✓";
    } catch (error) {
      if (content) content.innerHTML = `<p class="ga-empty">${escapeHTML(error.message || "AI coaching failed. Please try again.")}</p>`;
      button.disabled = false;
      button.textContent = "Try AI Coaching Again";
    }
  }

  function onAnalysisComplete(event) {
    currentResult = event.detail || window.latestATSResult || null;
    generatedForFingerprint = "";
    setTimeout(renderShell, 0);
  }

  ensureStyles();
  window.addEventListener("goResume:analysis-complete", onAnalysisComplete);
  const observer = new MutationObserver(() => {
    const panel = document.getElementById(PANEL_ID);
    if (panel) placePanel(panel);
  });
  observer.observe(document.body, { childList: true });
})();
