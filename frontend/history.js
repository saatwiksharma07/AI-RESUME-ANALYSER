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

  function visibleIntelligenceJobMatch() {
    const panel = document.getElementById("jobMatchV2");
    const scoreNode = panel?.querySelector(".jv-score strong");
    const scoreText = scoreNode?.textContent || "";
    const match = scoreText.match(/\d+(?:\.\d+)?/);
    if (!match) return null;
    const input = document.getElementById("jobDescriptionInput");
    const firstLine = String(input?.value || "").split(/\r?\n/).map(x => x.trim()).find(Boolean) || "Target Job";
    const canonical = window.latestJobMatchResult && typeof window.latestJobMatchResult === "object" ? window.latestJobMatchResult : {};
    return {
      score: score(match[0]),
      intelligenceMatchScore: score(match[0]),
      evidenceMatchScore: score(canonical.evidenceMatchScore ?? canonical.evidenceAwareScore ?? canonical.score),
      jobTitle: String(canonical.jobTitle || firstLine.replace(/^job\s*title\s*:\s*/i, "Target Job")).slice(0, 160),
      requiredSkills: Array.isArray(canonical.requiredSkills) ? canonical.requiredSkills.slice(0, 30) : [],
      preferredSkills: Array.isArray(canonical.preferredSkills) ? canonical.preferredSkills.slice(0, 30) : [],
      matchedSkills: Array.isArray(canonical.matchedSkills) ? canonical.matchedSkills.slice(0, 30) : [],
      missingSkills: Array.isArray(canonical.missingSkills) ? canonical.missingSkills.slice(0, 30) : [],
      recommendations: [],
      breakdown: { source: "Job Match Intelligence V2.5" }
    };
  }

  function compactJobMatch(result) {
    const source = result && typeof result === "object" ? result : null;
    if (!source) return null;
    return {
      score: score(source.score),
      intelligenceMatchScore: source.intelligenceMatchScore == null ? null : score(source.intelligenceMatchScore),
      evidenceMatchScore: score(source.evidenceMatchScore ?? source.evidenceAwareScore ?? source.score),
      jobTitle: String(source.jobTitle || source.title || "Target Job").slice(0, 160),
      requiredSkills: Array.isArray(source.requiredSkills) ? source.requiredSkills.slice(0, 30) : [],
      preferredSkills: Array.isArray(source.preferredSkills) ? source.preferredSkills.slice(0, 30) : [],
      matchedSkills: Array.isArray(source.matchedSkills) ? source.matchedSkills.slice(0, 30) : [],
      missingSkills: Array.isArray(source.missingSkills) ? source.missingSkills.slice(0, 30) : [],
      recommendations: Array.isArray(source.recommendations) ? source.recommendations.slice(0, 10) : [],
      breakdown: source.breakdown && typeof source.breakdown === "object" ? source.breakdown : null
    };
  }

  function getCurrentJobMatch() {
    const intelligence = visibleIntelligenceJobMatch();
    if (intelligence) return intelligence;
    return compactJobMatch(window.latestJobMatchResult);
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
    const jobMatch = getCurrentJobMatch();
    const payload = {
      fileName: document.getElementById("fileName")?.textContent || "Resume.pdf",
      resumeScore: score(result.resumeScore),
      careerProfileScore: score(result.careerProfileScore),
      jobMatchScore: jobMatch ? jobMatch.score : null,
      jobMatch,
      historyId: currentHistoryId || null,
      report: result
    };
    // Keep zero as a meaningful score instead of treating it as an empty value.
    const fingerprint = [
      payload.fileName,
      payload.resumeScore,
      payload.careerProfileScore,
      payload.jobMatchScore,
      jobMatch?.evidenceMatchScore ?? "",
      jobMatch?.intelligenceMatchScore ?? ""
    ].join("|");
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
    // V2.5 intentionally renders after the legacy matcher finishes. Wait for
    // the visible intelligence panel so history stores the score the user saw.
    window.setTimeout(() => {
      if (window.latestATSResult) enqueueSave(window.latestATSResult);
    }, 2200);
  });
})();
