// GO RESUME — Job Match Evidence Bridge V1.4
// Makes the Unified Evidence Engine the canonical source for the evidence match score.
// The separate V2.5 renderer may expose an Intelligence Match score; the labels stay explicit.
(function () {
  "use strict";

  const ENGINE = "goResumeEvidence";
  const KNOWN = [
    "javascript", "typescript", "python", "java", "c++", "c#", "go", "react", "next.js", "node.js", "express",
    "fastapi", "django", "spring", "sql", "mongodb", "postgresql", "mysql", "aws", "azure", "gcp", "docker",
    "kubernetes", "git", "github", "rest api", "graphql", "pytorch", "tensorflow", "scikit-learn", "pandas", "numpy",
    "figma", "html", "css", "tailwind", "machine learning", "deep learning", "data structures", "algorithms",
    "generative ai", "llm", "rag", "testing", "linux", "ci/cd"
  ];

  const ALIASES = {
    javascript: ["javascript", "js", "ecmascript"],
    typescript: ["typescript", "ts"],
    react: ["react", "reactjs", "react.js"],
    "next.js": ["next.js", "nextjs", "next js"],
    "node.js": ["node.js", "nodejs", "node js"],
    "rest api": ["rest api", "rest apis", "restful api", "restful apis"],
    "data structures": ["data structures", "data structure", "dsa"],
    algorithms: ["algorithms", "algorithm", "dsa"],
    "machine learning": ["machine learning", "machine-learning", "ml"],
    "generative ai": ["generative ai", "generative artificial intelligence"],
    llm: ["llm", "llms", "large language model", "large language models"],
    rag: ["rag", "retrieval augmented generation", "retrieval-augmented generation"],
    "ci/cd": ["ci/cd", "cicd", "continuous integration", "continuous delivery"]
  };

  const esc = value => String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;").replace(/'/g, "&#039;");

  const norm = value => String(value || "")
    .toLowerCase().replace(/[^a-z0-9+#/]+/g, " ").replace(/\s+/g, " ").trim();

  function contains(text, skill) {
    const raw = String(text || "");
    if (skill === "c++") return /(^|[^a-z0-9])c\s*\+\s*\+([^a-z0-9]|$)/i.test(raw);
    if (skill === "c#") return /(^|[^a-z0-9])c\s*#([^a-z0-9]|$)/i.test(raw);
    if (skill === "go") return /(^|\s)(go|golang)(\s|$)/i.test(raw);
    const normalized = ` ${norm(raw)} `;
    return (ALIASES[skill] || [skill]).some(alias => normalized.includes(` ${norm(alias)} `));
  }

  function classifyJD(raw) {
    const required = [], preferred = [];
    let mode = "general";
    for (const line of String(raw || "").split(/\r?\n/)) {
      const clean = line.trim();
      if (!clean) continue;
      const heading = clean.replace(/[:：]\s*$/, "");
      if (/^(required|requirements|required qualifications|required skills|required experience|must have|mandatory|minimum qualifications)$/i.test(heading)) {
        mode = "required";
        continue;
      }
      if (/^(preferred|preferred qualifications|preferred skills|nice to have|nice-to-have|bonus|plus|optional)$/i.test(heading)) {
        mode = "preferred";
        continue;
      }
      if (/^(responsibilities|responsibility|what you.?ll do|what you will do|key responsibilities|duties|role responsibilities)$/i.test(heading)) {
        mode = "responsibility";
        continue;
      }
      if (mode !== "required" && mode !== "preferred") continue;
      for (const skill of KNOWN) {
        if (contains(clean, skill)) (mode === "required" ? required : preferred).push(skill);
      }
    }
    return { required: [...new Set(required)], preferred: [...new Set(preferred)] };
  }

  function refresh() {
    const engine = window[ENGINE];
    const input = document.getElementById("jobDescriptionInput");
    const box = document.getElementById("jobMatchV2");
    if (!engine?.model || !input || !input.value.trim() || !box) return false;

    const raw = input.value;
    const parsed = classifyJD(raw);
    const base = engine.buildJobEvidence(raw);
    const job = { ...base, requiredSkills: parsed.required, preferredSkills: parsed.preferred };
    const result = engine.matchJob(job);
    const required = result.required || {};
    const preferred = result.preferred || {};
    const score = Number(result.score) || 0;
    const baseResult = window.latestJobMatchResult || {};
    const signature = JSON.stringify({ version: engine.model.version, raw, required: parsed.required, preferred: parsed.preferred });

    if (box.dataset.matchSignature === signature) return true;
    box.dataset.matchSignature = signature;

    const reqPct = required.percentage == null ? 100 : required.percentage;
    const prefPct = preferred.percentage == null ? 100 : preferred.percentage;
    const matchedSkills = result.matchedSkills || [];
    const missingSkills = result.missingSkills || [];

    // Keep the visible Intelligence Match score produced by the intelligence
    // matcher. Evidence Match is a separate canonical signal and must not be
    // silently relabeled as Intelligence Match.
    const intelligenceScoreEl = box.querySelector(".jv-score strong");
    const intelligenceScore = Number.parseFloat(String(intelligenceScoreEl?.textContent || "").replace(/[^0-9.]/g, ""));
    if (!box.querySelector(".jv-evidence-score")) {
      const scoreCard = box.querySelector(".jv-score");
      if (scoreCard) {
        const badge = document.createElement("small");
        badge.className = "jv-evidence-score";
        badge.textContent = "Evidence Match: " + score + "/100";
        scoreCard.appendChild(badge);
      }
    } else {
      box.querySelector(".jv-evidence-score").textContent = "Evidence Match: " + score + "/100";
    }

    const cards = box.querySelectorAll(".jv-grid .jv-card");
    if (cards[0]) {
      const value = cards[0].querySelector("strong");
      const meta = cards[0].querySelector("small");
      if (value) value.textContent = `${reqPct}%`;
      if (meta) meta.textContent = `${required.matched || 0}/${required.total || 0} covered`;
    }
    if (cards[1]) {
      const value = cards[1].querySelector("strong");
      const meta = cards[1].querySelector("small");
      if (value) value.textContent = `${prefPct}%`;
      if (meta) meta.textContent = `${preferred.matched || 0}/${preferred.total || 0} covered`;
    }

    const panels = box.querySelectorAll(".jv-columns .jv-panel");
    if (panels[0]) {
      const chips = panels[0].querySelector(".jv-chips");
      if (chips) chips.innerHTML = matchedSkills.slice(0, 12)
        .map(skill => `<span class="jv-chip jv-match">${esc(skill)} · unified evidence</span>`).join("")
        || '<span class="jv-empty">No supporting evidence detected.</span>';
    }
    if (panels[1]) {
      const chips = panels[1].querySelector(".jv-chips");
      if (chips) chips.innerHTML = missingSkills.slice(0, 10)
        .map(skill => `<span class="jv-chip jv-missing">${esc(skill)}</span>`).join("")
        || '<span class="jv-empty">No major skill gaps detected.</span>';
    }

    const foot = box.querySelector(".jv-foot");
    if (foot) foot.textContent = "Evidence Match is calculated from the Unified Evidence Engine. The separate Intelligence Match may use broader JD language, experience and project signals.";

    if (window.latestJobMatchResult && typeof window.latestJobMatchResult === "object") {
      if (typeof window.latestJobMatchResult.baseScore !== "number") window.latestJobMatchResult.baseScore = Number(window.latestJobMatchResult.score) || 0;
      window.latestJobMatchResult.score = score;
      window.latestJobMatchResult.evidenceAwareScore = score;
      if (Number.isFinite(intelligenceScore)) window.latestJobMatchResult.intelligenceMatchScore = intelligenceScore;
      window.latestJobMatchResult.evidenceMatchScore = score;
      window.latestJobMatchResult.requiredSkills = parsed.required;
      window.latestJobMatchResult.preferredSkills = parsed.preferred;
      window.latestJobMatchResult.matchedSkills = matchedSkills;
      window.latestJobMatchResult.missingSkills = missingSkills;
      window.latestJobMatchResult.jobTitle = baseResult.title || baseResult.jobTitle || "Target Job";
      window.latestJobMatchResult.breakdown = {
        ...(baseResult.breakdown || {}),
        requiredCoverage: reqPct,
        preferredCoverage: prefPct,
        evidenceAwareScore: score,
        evidenceMatchScore: score
      };
    }

    const status = document.getElementById("jobMatchStatus");
    if (status) status.textContent = Number.isFinite(intelligenceScore)
      ? "Evidence Match: " + score + "/100 · Intelligence Match: " + intelligenceScore + "/100."
      : "Evidence Match calculated: " + score + "/100 from unified resume/JD evidence.";
    if (!document.getElementById("goResumeJobEvidenceScoreStyle")) {
      const style = document.createElement("style");
      style.id = "goResumeJobEvidenceScoreStyle";
      style.textContent = ".jv-evidence-score{display:block;margin-top:6px;font-size:10px;opacity:.58;font-weight:600;letter-spacing:.01em}";
      document.head.appendChild(style);
    }
    box.dataset.evidenceEngine = "1.1.0";
    box.dataset.evidenceMatchScore = String(score);
    window.dispatchEvent(new CustomEvent("goResume:job-match-evidence-ready", {
      detail: { score, intelligenceScore: Number.isFinite(intelligenceScore) ? intelligenceScore : null }
    }));
    window.dispatchEvent(new CustomEvent("goResume:job-match-finalized", {
      detail: { evidenceMatchScore: score, intelligenceMatchScore: Number.isFinite(intelligenceScore) ? intelligenceScore : null }
    }));
    return true;
  }

  function watch() {
    if (!window[ENGINE]) return;
    refresh();
    const rerender = () => setTimeout(refresh, 0);
    window.addEventListener("goResume:evidence-ready", rerender);
    window.addEventListener("goResume:analysis-complete", rerender);
    const input = document.getElementById("jobDescriptionInput");
    if (input && input.dataset.evidenceBridgeBound !== "true") {
      input.dataset.evidenceBridgeBound = "true";
      input.addEventListener("input", rerender);
    }
    if (document.body && !document.body.dataset.jobMatchEvidenceObserver) {
      document.body.dataset.jobMatchEvidenceObserver = "true";
      const observer = new MutationObserver(() => refresh());
      observer.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => observer.disconnect(), 12000);
    }
  }

  window.addEventListener("goResume:evidence-ready", watch);
  window.addEventListener("goResume:job-match-rendered", () => { watch(); refresh(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
  else setTimeout(watch, 300);
})();
