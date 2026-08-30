// GO RESUME — analysis history UI
(function initAnalysisHistory() {
  "use strict";

  const HISTORY_ID = "goResumeAnalysisHistory";
  let lastSavedFingerprint = "";

  const escapeHTML = value => String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;").replace(/'/g, "&#039;");

  function ensureStyles() {
    if (document.getElementById("goResumeHistoryStyles")) return;
    const style = document.createElement("style");
    style.id = "goResumeHistoryStyles";
    style.textContent = `
      #${HISTORY_ID}{width:min(1180px,calc(100% - 40px));margin:28px auto 70px;padding:28px;border:1px solid rgba(255,255,255,.09);border-radius:24px;background:rgba(11,18,32,.72);box-shadow:0 24px 70px rgba(0,0,0,.20);display:none;color:#fff}
      #${HISTORY_ID}.visible{display:block}
      .gh-head{display:flex;align-items:end;justify-content:space-between;gap:18px;margin-bottom:18px}.gh-eyebrow{font-size:10px;letter-spacing:.18em;text-transform:uppercase;opacity:.5}.gh-title{margin:5px 0 0;font-size:25px}.gh-note{margin:6px 0 0;font-size:12px;opacity:.55}.gh-refresh{border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);color:#dbe4ff;border-radius:10px;padding:9px 13px;cursor:pointer}.gh-refresh:hover{background:rgba(255,255,255,.08)}
      .gh-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.gh-card{position:relative;padding:17px;border:1px solid rgba(255,255,255,.08);border-radius:16px;background:rgba(255,255,255,.035)}.gh-file{font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:24px}.gh-date{font-size:10px;opacity:.45;margin-top:5px}.gh-scores{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:15px}.gh-score{padding:10px;border-radius:11px;background:rgba(255,255,255,.045)}.gh-score strong{display:block;font-size:20px}.gh-score span{font-size:9px;text-transform:uppercase;letter-spacing:.04em;opacity:.48}.gh-score.job strong{color:#9fb9ff}.gh-delete{position:absolute;right:12px;top:11px;border:0;background:transparent;color:rgba(255,255,255,.4);font-size:17px;cursor:pointer}.gh-delete:hover{color:#ff9e9e}.gh-empty{padding:22px;border:1px dashed rgba(255,255,255,.11);border-radius:15px;font-size:13px;opacity:.58}.gh-status{font-size:11px;opacity:.5;margin-top:12px}
      @media(max-width:850px){.gh-grid{grid-template-columns:1fr 1fr}}@media(max-width:600px){#${HISTORY_ID}{width:calc(100% - 24px);padding:20px}.gh-head{align-items:flex-start;flex-direction:column}.gh-grid{grid-template-columns:1fr}.gh-scores{grid-template-columns:repeat(3,1fr)}}
    `;
    document.head.appendChild(style);
  }

  function ensureContainer() {
    let container = document.getElementById(HISTORY_ID);
    if (container) return container;
    ensureStyles();
    container = document.createElement("section");
    container.id = HISTORY_ID;
    container.setAttribute("aria-label", "Analysis history");
    const upload = document.getElementById("upload");
    if (upload?.parentNode) upload.parentNode.insertBefore(container, upload.nextSibling);
    else document.body.appendChild(container);
    return container;
  }

  function score(value) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
  }

  function dateLabel(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Recently analyzed" : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  }

  function fingerprint(result) {
    return [result?.fileName, score(result?.resumeScore), score(result?.careerProfileScore), score(result?.jobMatchScore)].join("|");
  }

  async function api(path = "", options = {}) {
    const response = await fetch(`/api/analysis/history${path}`, {
      credentials: "same-origin", cache: "no-store", ...options,
      headers: { Accept: "application/json", "Content-Type": "application/json", ...(options.headers || {}) }
    });
    let data = {};
    try { data = await response.json(); } catch (_) {}
    if (!response.ok) throw new Error(data.error || "History service unavailable.");
    return data;
  }

  function render(analyses) {
    const container = ensureContainer();
    const rows = Array.isArray(analyses) ? analyses : [];
    container.innerHTML = `
      <div class="gh-head"><div><div class="gh-eyebrow">Your workspace</div><h2 class="gh-title">Analysis History</h2><p class="gh-note">Your latest resume analyses are saved securely. Raw resume text is never stored here.</p></div><button class="gh-refresh" id="ghRefresh" type="button">↻ Refresh</button></div>
      ${rows.length ? `<div class="gh-grid">${rows.map(item => {
        const job = item.job_match_score === null || item.job_match_score === undefined ? "—" : score(item.job_match_score);
        return `<article class="gh-card"><button class="gh-delete" data-history-delete="${escapeHTML(item.id)}" type="button" aria-label="Delete analysis">×</button><div class="gh-file" title="${escapeHTML(item.file_name)}">${escapeHTML(item.file_name)}</div><div class="gh-date">${escapeHTML(dateLabel(item.created_at))}</div><div class="gh-scores"><div class="gh-score"><strong>${score(item.resume_score)}</strong><span>ATS</span></div><div class="gh-score"><strong>${score(item.career_profile_score)}</strong><span>Profile</span></div><div class="gh-score job"><strong>${job}</strong><span>Job match</span></div></div></article>`;
      }).join("")}</div>` : `<div class="gh-empty">No saved analyses yet. Run your first resume analysis and it will appear here automatically.</div>`}
      <div class="gh-status" id="ghStatus">${rows.length ? `${rows.length} saved analysis${rows.length === 1 ? "" : "es"} · newest first` : ""}</div>
    `;
    container.classList.add("visible");
    document.getElementById("ghRefresh")?.addEventListener("click", load);
    container.querySelectorAll("[data-history-delete]").forEach(button => button.addEventListener("click", async () => {
      if (!confirm("Delete this analysis from your history?")) return;
      button.disabled = true;
      try { await api(`?id=${encodeURIComponent(button.dataset.historyDelete)}`, { method: "DELETE", headers: { Accept: "application/json" } }); await load(); }
      catch (error) { button.disabled = false; const status = document.getElementById("ghStatus"); if (status) status.textContent = error.message; }
    }));
  }

  async function load() {
    try {
      const data = await api();
      render(data.analyses || []);
    } catch (error) {
      // A missing migration must never break the core resume analysis experience.
      const container = ensureContainer();
      container.innerHTML = `<div class="gh-head"><div><div class="gh-eyebrow">Your workspace</div><h2 class="gh-title">Analysis History</h2><p class="gh-note">History is currently unavailable. Your resume analysis itself is unaffected.</p></div></div>`;
      container.classList.add("visible");
      console.info("GO RESUME analysis history unavailable:", error.message);
    }
  }

  async function save(result) {
    if (!result || typeof result !== "object") return;
    const payload = {
      fileName: document.getElementById("fileName")?.textContent || "Resume.pdf",
      resumeScore: score(result.resumeScore),
      careerProfileScore: score(result.careerProfileScore),
      jobMatchScore: window.latestJobMatchResult?.score ?? null,
      report: result
    };
    const key = fingerprint(payload);
    if (key === lastSavedFingerprint) return;
    try {
      await api("", { method: "POST", body: JSON.stringify(payload) });
      lastSavedFingerprint = key;
      await load();
    } catch (error) {
      console.info("GO RESUME could not save analysis history:", error.message);
    }
  }

  function installEvents() {
    window.addEventListener("goResume:analysis-complete", event => save(event.detail));
    window.addEventListener("goResume:job-match", event => {
      const latest = window.latestATSResult;
      if (latest) save(latest);
    });
    // Job Match V4 is also supported without modifying the core matching engine:
    // save again shortly after its existing button handler updates the result.
    document.getElementById("jobMatchBtn")?.addEventListener("click", () => {
      window.setTimeout(() => {
        if (window.latestATSResult && window.latestJobMatchResult) save(window.latestATSResult);
      }, 120);
    });
  }

  function boot() {
    ensureStyles();
    installEvents();
    load();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
