// GO RESUME — analysis history persistence bridge
// The history UI lives on history.html. This file only saves completed analyses
// from the main analyzer page so the home screen stays clean.
(function installAnalysisHistoryPersistence() {
  "use strict";

  let lastSavedFingerprint = "";
  let currentHistoryId = "";
  let saveQueue = Promise.resolve();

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
      jobTitle: String(source.jobTitle || source.title || "Target Job").slice(0, 160),
      requiredSkills: Array.isArray(source.requiredSkills) ? source.requiredSkills.slice(0, 30) : [],
      preferredSkills: Array.isArray(source.preferredSkills) ? source.preferredSkills.slice(0, 30) : [],
      matchedSkills: Array.isArray(source.matchedSkills) ? source.matchedSkills.slice(0, 30) : [],
      missingSkills: Array.isArray(source.missingSkills) ? source.missingSkills.slice(0, 30) : [],
      recommendations: Array.isArray(source.recommendations) ? source.recommendations.slice(0, 10) : [],
      breakdown: source.breakdown && typeof source.breakdown === "object" ? source.breakdown : null
    };
  }

  function enqueueSave(result) {
    // Analysis completion and Job Match can fire within the same event loop.
    // Serialize writes so the job-match update cannot race the initial insert
    // and accidentally create two history records.
    saveQueue = saveQueue.catch(() => {}).then(() => save(result));
    return saveQueue;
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
    enqueueSave(event.detail);
  });

  window.addEventListener("goResume:job-match", () => {
    const latest = window.latestATSResult;
    if (latest) enqueueSave(latest);
  });

  document.getElementById("jobMatchBtn")?.addEventListener("click", () => {
    window.setTimeout(() => {
      if (window.latestATSResult && window.latestJobMatchResult) enqueueSave(window.latestATSResult);
    }, 180);
  });
})();
