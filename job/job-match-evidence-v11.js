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

  // Read formatted and inline requirement headings without turning ordinary
  // responsibilities into mandatory skills. Required wins when a skill appears
  // in both buckets so coverage is never double-counted.
  function requirementMode(heading) {
    if (/^(required|requirements|required qualifications|required skills|required experience|must have|mandatory|minimum qualifications)$/i.test(heading)) return "required";
    if (/^(preferred|preferred qualifications|preferred skills|nice to have|nice-to-have|bonus|plus|optional|desired qualifications)$/i.test(heading)) return "preferred";
    if (/^(responsibilities|responsibility|what you.?ll do|what you will do|key responsibilities|duties|role responsibilities)$/i.test(heading)) return "responsibility";
    return null;
  }

  function classifyJD(raw) {
    const required = [], preferred = [];
    let mode = "general";
    for (const line of String(raw || "").split(/\r?\n/)) {
      const clean = line.trim();
      if (!clean) continue;
      const heading = clean
        .replace(/^\s*#{1,6}\s*/, "")
        .replace(/^[\-•*\d.)\s]+/, "")
        .replace(/^\*+|\*+$/g, "")
        .replace(/^_+|_+$/g, "")
        .trim();
      const plainHeading = heading.replace(/[:：]\s*$/, "").trim();
      const sectionMode = requirementMode(plainHeading);
      if (sectionMode) { mode = sectionMode; continue; }

      // Examples: "Required Skills: Python, SQL", "Preferred: Docker".
      const inline = /^([^:：]+)[:：]\s*(.+)$/.exec(heading);
      const inlineMode = inline ? requirementMode(inline[1].trim()) : null;
      if (inlineMode) mode = inlineMode;
      const skillLine = inlineMode ? inline[2] : clean;

      // Explicit statements also work without a heading:
      // "Must have Python" or "Docker is preferred".
      const saysRequired = /\b(?:required|must[\s-]+have|mandatory|minimum qualifications)\b/i.test(skillLine);
      const saysPreferred = /\b(?:preferred|nice[\s-]+to[\s-]+have|bonus|optional)\b/i.test(skillLine);
      const lineMode = inlineMode || (saysRequired !== saysPreferred
        ? (saysRequired ? "required" : "preferred")
        : mode);
      if (lineMode !== "required" && lineMode !== "preferred") continue;
      for (const skill of KNOWN) {
        if (contains(skillLine, skill)) (lineMode === "required" ? required : preferred).push(skill);
      }
    }
    const requiredUnique = [...new Set(required)];
    return {
      required: requiredUnique,
      preferred: [...new Set(preferred)].filter(skill => !requiredUnique.includes(skill))
    };
  }

  function resumeSource() {
    const r = window.resumeData && typeof window.resumeData === "object" ? window.resumeData : {};
    const fields = ["summary", "skills", "experience", "projects", "education", "certifications", "achievements", "positions", "languages"];
    return {
      all: fields.flatMap(key => Array.isArray(r[key]) ? r[key] : [r[key]])
        .filter(Boolean)
        .map(value => typeof value === "string" ? value : JSON.stringify(value))
        .join(" "),
      experience: Array.isArray(r.experience) ? r.experience.map(value => typeof value === "string" ? value : JSON.stringify(value)).join(" ") : String(r.experience || ""),
      projects: Array.isArray(r.projects) ? r.projects.map(value => typeof value === "string" ? value : JSON.stringify(value)).join(" ") : String(r.projects || "")
    };
  }

  function fallbackEvidence(parsed) {
    const source = resumeSource();
    const evidenceFor = skill => {
      const aliases = ALIASES[skill] || [skill];
      const hit = text => aliases.some(alias => contains(text, skill) || contains(text, alias));
      if (hit(source.experience) || hit(source.projects)) return "demonstrated";
      if (hit(source.all)) return "mentioned";
      return "missing";
    };
    const allSkills = [...new Set([...parsed.required, ...parsed.preferred])];
    const evidence = allSkills.map(name => ({ name, evidence: evidenceFor(name) }));
    const requiredItems = parsed.required.map(name => ({ name, evidence: evidenceFor(name) }));
    const preferredItems = parsed.preferred.map(name => ({ name, evidence: evidenceFor(name) }));
    const weight = { demonstrated: 1, mentioned: 0.5, missing: 0 };
    const pct = items => items.length
      ? Math.round(items.reduce((sum, item) => sum + weight[item.evidence], 0) / items.length * 100)
      : null;
    const requiredPct = pct(requiredItems);
    const preferredPct = pct(preferredItems);
    const score = requiredPct == null
      ? (preferredPct ?? 0)
      : preferredPct == null
        ? requiredPct
        : Math.round(requiredPct * 0.75 + preferredPct * 0.25);
    return {
      score,
      required: { percentage: requiredPct, matched: requiredItems.filter(x => x.evidence !== "missing").length, demonstrated: requiredItems.filter(x => x.evidence === "demonstrated").length, mentioned: requiredItems.filter(x => x.evidence === "mentioned").length, missingCount: requiredItems.filter(x => x.evidence === "missing").length, total: requiredItems.length },
      preferred: { percentage: preferredPct, matched: preferredItems.filter(x => x.evidence !== "missing").length, demonstrated: preferredItems.filter(x => x.evidence === "demonstrated").length, mentioned: preferredItems.filter(x => x.evidence === "mentioned").length, missingCount: preferredItems.filter(x => x.evidence === "missing").length, total: preferredItems.length },
      matchedSkills: evidence.filter(x => x.evidence !== "missing").map(x => x.name),
      missingSkills: evidence.filter(x => x.evidence === "missing").map(x => x.name)
    };
  }

  // A new analysis replaces the evidence model object, even when the job text
  // and engine version are unchanged. Track object identity (not resume text)
  // so cached results cannot leak into the next analysis.
  let lastEvidenceModel = null;
  let evidenceRevision = 0;
  let requiresJobRerun = false;

  function refresh() {
    const engine = window[ENGINE];
    const input = document.getElementById("jobDescriptionInput");
    const box = document.getElementById("jobMatchV2");
    if (!engine?.model || !input || !input.value.trim() || !box || requiresJobRerun) return false;
    if (lastEvidenceModel !== engine.model) {
      if (lastEvidenceModel && box.dataset.matchSignature) {
        // Intelligence Match was computed for the previous resume. A new
        // Evidence Match must not be presented beside that stale value.
        const oldIntelligence = box.querySelector(".jv-score strong");
        const oldLabel = box.querySelector(".jv-score span");
        if (oldIntelligence) oldIntelligence.textContent = "—";
        if (oldLabel) oldLabel.textContent = "Recalculate Intelligence Match";
      }
      lastEvidenceModel = engine.model;
      evidenceRevision += 1;
    }

    const raw = input.value;
    const parsed = classifyJD(raw);
    const parsedHasRequirements = parsed.required.length > 0 || parsed.preferred.length > 0;
    // Shared by both the scorable and insufficient-signals branches.
    const signature = JSON.stringify({ evidenceRevision, version: engine.model.version, raw, required: parsed.required, preferred: parsed.preferred });

    // Do not turn an empty/unrecognized requirements list into 100% coverage.
    // Clear numeric match state and finalize the panel with an explicit N/A.
    if (!parsedHasRequirements) {
      if (box.dataset.matchSignature === signature) return true;
      box.dataset.matchSignature = signature;
      const intelligenceScoreEl = box.querySelector(".jv-score strong");
      const intelligenceLabel = box.querySelector(".jv-score span");
      if (intelligenceScoreEl) intelligenceScoreEl.textContent = "—";
      if (intelligenceLabel) intelligenceLabel.textContent = "Insufficient JD signals";
      let evidenceBadge = box.querySelector(".jv-evidence-score");
      if (!evidenceBadge) {
        const scoreCard = box.querySelector(".jv-score");
        if (scoreCard) {
          evidenceBadge = document.createElement("small");
          evidenceBadge.className = "jv-evidence-score";
          scoreCard.appendChild(evidenceBadge);
        }
      }
      if (evidenceBadge) evidenceBadge.textContent = "Evidence Match: unavailable";
      const cards = box.querySelectorAll(".jv-grid .jv-card");
      for (const index of [0, 1]) {
        if (cards[index]?.querySelector("strong")) cards[index].querySelector("strong").textContent = "—";
        if (cards[index]?.querySelector("small")) cards[index].querySelector("small").textContent = index === 0
          ? "No recognizable required skills"
          : "No recognizable preferred skills";
      }
      const panels = box.querySelectorAll(".jv-columns .jv-panel");
      for (const panel of panels) {
        const chips = panel.querySelector(".jv-chips");
        if (chips) chips.innerHTML = '<span class="jv-empty">No recognized skill requirements were found.</span>';
      }
      const foot = box.querySelector(".jv-foot");
      if (foot) foot.textContent = "No overall match score is shown until recognizable JD skill requirements are available.";
      const status = document.getElementById("jobMatchStatus");
      if (status) status.textContent = "Insufficient JD skill signals. Add clear required or preferred skills, then analyze again.";
      delete box.dataset.evidenceMatchScore;
      delete box.dataset.evidenceSource;
      window.latestJobMatchResult = null;
      window.dispatchEvent(new CustomEvent("goResume:job-match-finalized", {
        detail: { evidenceMatchScore: undefined, intelligenceMatchScore: undefined, insufficientSignals: true }
      }));
      return true;
    }

    const base = engine.buildJobEvidence(raw);
    // Pass the normalized skill buckets under the common shapes used by the
    // evidence model. This prevents the model from falling back to an empty
    // requirement set when its JD parser cannot classify a formatted heading.
    const job = {
      ...base,
      requiredSkills: parsed.required,
      preferredSkills: parsed.preferred,
      required: parsed.required,
      preferred: parsed.preferred,
      requirements: { required: parsed.required, preferred: parsed.preferred }
    };
    const engineResult = engine.matchJob(job);
    const engineRequired = engineResult.required || {};
    const enginePreferred = engineResult.preferred || {};
    const engineHasRequirements = Number(engineRequired.total || 0) + Number(enginePreferred.total || 0) > 0;
    const fallback = parsedHasRequirements && !engineHasRequirements ? fallbackEvidence(parsed) : null;
    const result = fallback || engineResult;
    const required = result.required || {};
    const preferred = result.preferred || {};
    const score = Number(result.score) || 0;
    const baseResult = window.latestJobMatchResult || {};

    if (box.dataset.matchSignature === signature) return true;
    box.dataset.matchSignature = signature;

    // An absent requirement bucket is N/A, not 100% coverage.
    const reqPct = required.percentage == null ? null : required.percentage;
    const prefPct = preferred.percentage == null ? null : preferred.percentage;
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
      if (value) value.textContent = reqPct === null ? "—" : `${reqPct}%`;
      if (meta) meta.textContent = reqPct === null ? "No required skills identified" : `${required.matched || 0}/${required.total || 0} covered`;
    }
    if (cards[1]) {
      const value = cards[1].querySelector("strong");
      const meta = cards[1].querySelector("small");
      if (value) value.textContent = prefPct === null ? "—" : `${prefPct}%`;
      if (meta) meta.textContent = prefPct === null ? "No preferred skills identified" : `${preferred.matched || 0}/${preferred.total || 0} covered`;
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
    box.dataset.evidenceEngine = fallback ? "1.4.0-fallback" : "1.4.0";
    box.dataset.evidenceMatchScore = String(score);
    box.dataset.evidenceSource = fallback ? "parsed-jd-fallback" : "unified-engine";
    window.dispatchEvent(new CustomEvent("goResume:job-match-evidence-ready", {
      detail: { score, intelligenceScore: Number.isFinite(intelligenceScore) ? intelligenceScore : null }
    }));
    window.dispatchEvent(new CustomEvent("goResume:job-match-finalized", {
      detail: { evidenceMatchScore: score, intelligenceMatchScore: Number.isFinite(intelligenceScore) ? intelligenceScore : null }
    }));
    return true;
  }

    window.addEventListener("goResume:job-match-finalized", function(event) {
      const currentBox = document.getElementById("jobMatchV2");
      const currentStatus = document.getElementById("jobMatchStatus");
      const detail = event && event.detail ? event.detail : {};
      const scoreValue = detail.evidenceMatchScore ?? currentBox?.dataset?.evidenceMatchScore;
      const intelligenceValue = detail.intelligenceMatchScore;
      const evidenceScore = scoreValue == null || scoreValue === "" ? NaN : Number(scoreValue);
      const intelligence = intelligenceValue == null || intelligenceValue === "" ? NaN : Number(intelligenceValue);
      if (currentStatus && Number.isFinite(evidenceScore)) {
        currentStatus.textContent = Number.isFinite(intelligence)
          ? "Job Match finalized: " + evidenceScore + "/100 evidence · " + intelligence + "/100 intelligence."
          : "Job Match finalized: " + evidenceScore + "/100 from unified resume/JD evidence.";
      }
    });
  function watch() {
    if (!window[ENGINE]) return;
    refresh();
    const rerender = () => setTimeout(refresh, 0);
    window.addEventListener("goResume:evidence-ready", rerender);
    window.addEventListener("goResume:analysis-complete", rerender);
    const input = document.getElementById("jobDescriptionInput");
    if (input && input.dataset.evidenceBridgeBound !== "true") {
      input.dataset.evidenceBridgeBound = "true";
      input.addEventListener("input", () => {
        // The old Intelligence Match belongs to the previous JD. Do not
        // replace only its Evidence Match while keeping a misleading score.
        requiresJobRerun = true;
        const currentBox = document.getElementById("jobMatchV2");
        if (currentBox) {
          delete currentBox.dataset.matchSignature;
          delete currentBox.dataset.evidenceMatchScore;
          delete currentBox.dataset.evidenceSource;
          const score = currentBox.querySelector(".jv-score strong");
          const label = currentBox.querySelector(".jv-score span");
          const badge = currentBox.querySelector(".jv-evidence-score");
          if (score) score.textContent = "—";
          if (label) label.textContent = "Job description changed";
          if (badge) badge.textContent = "Evidence Match: recalculate";
        }
        window.latestJobMatchResult = null;
        const status = document.getElementById("jobMatchStatus");
        if (status) status.textContent = "Job description changed. Click Analyze Job Match to recalculate.";
      });
    }
    if (document.body && !document.body.dataset.jobMatchEvidenceObserver) {
      document.body.dataset.jobMatchEvidenceObserver = "true";
      const observer = new MutationObserver(() => refresh());
      observer.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => observer.disconnect(), 12000);
    }
  }

  window.addEventListener("goResume:evidence-ready", watch);
  window.addEventListener("goResume:job-match-rendered", () => {
    requiresJobRerun = false;
    // The renderer can produce a fresh Intelligence Match for the same JD.
    // Always reconcile the new result with canonical evidence.
    const box = document.getElementById("jobMatchV2");
    if (box) delete box.dataset.matchSignature;
    watch();
    refresh();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
  else setTimeout(watch, 300);
})();
