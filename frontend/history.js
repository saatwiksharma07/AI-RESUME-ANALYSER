// GO RESUME — analysis history persistence bridge
// The history UI lives on history.html. This file only saves completed analyses
// from the main analyzer page so the home screen stays clean.
(function installAnalysisHistoryPersistence() {
  "use strict";

  let lastSavedFingerprint = "";
  let currentHistoryId = "";

  function score(value) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0;
  }

  async function api(options = {}) {
    const response = await fetch("/api/analysis/history", {
      credentials: "same-origin", cache: "no-store", ...options,
      headers: { Accept: "application/json", "Content-Type": "application/json", ...(options.headers || {}) }
    });
    let data = {};
    try { data = await response.json(); } catch (_) {}
    if (!response.ok) throw new Error(data.error || "History service unavailable.");
    return data;
  }

  function compactJobMatch(result) {
    const source = result && typeof result === "object" ? result : null;
    if (!source) return null;
    return {
      score: score(source.score),
      jobTitle: source.jobTitle || source.title || "Target Job",
      requiredSkills: Array.isArray(source.requiredSkills) ? source.requiredSkills : [],
      preferredSkills: Array.isArray(source.preferredSkills) ? source.preferredSkills : [],
      matchedSkills: Array.isArray(source.matchedSkills) ? source.matchedSkills : [],
      missingSkills: Array.isArray(source.missingSkills) ? source.missingSkills : [],
      recommendations: Array.isArray(source.recommendations) ? source.recommendations : [],
      breakdown: source.breakdown && typeof source.breakdown === "object" ? source.breakdown : null
    };
  }

  async function save(result) {
    if (!result || typeof result !== "object") return;
    const jobMatch = compactJobMatch(window.latestJobMatchResult);
    const payload = {
      fileName: document.getElementById("fileName")?.textContent || "Resume.pdf",
      resumeScore: score(result.resumeScore),
      careerProfileScore: score(result.careerProfileScore),
      jobMatchScore: jobMatch ? jobMatch.score : null,
      jobMatch,
      historyId: currentHistoryId || null,
      report: result
    };
    const fingerprint = [payload.fileName, payload.resumeScore, payload.careerProfileScore, payload.jobMatchScore].join("|");
    if (!currentHistoryId && fingerprint === lastSavedFingerprint) return;
    try {
      const data = await api({ method: "POST", body: JSON.stringify(payload) });
      const saved = data?.analysis;
      if (saved?.id) currentHistoryId = String(saved.id);
      lastSavedFingerprint = fingerprint;
    } catch (error) {
      console.info("GO RESUME could not save analysis history:", error.message);
    }
  }

  window.addEventListener("goResume:analysis-complete", event => {
    // A new resume analysis starts a new history record.
    currentHistoryId = "";
    lastSavedFingerprint = "";
    save(event.detail);
  });

  window.addEventListener("goResume:job-match", event => {
    const latest = window.latestATSResult;
    if (latest) save(latest);
  });

  document.getElementById("jobMatchBtn")?.addEventListener("click", () => {
    window.setTimeout(() => {
      if (window.latestATSResult && window.latestJobMatchResult) save(window.latestATSResult);
    }, 180);
  });
})();