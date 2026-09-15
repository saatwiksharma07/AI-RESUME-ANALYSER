// GO RESUME — Unified Evidence Engine V1
// Builds one normalized evidence model that downstream scoring, job matching,
// GitHub/LinkedIn evidence and AI coaching can consume consistently.
(function installEvidenceEngine() {
  "use strict";

  const VERSION = "1.0.0";
  const MAX_ITEMS = 100;
  const ENGINE_KEY = "goResumeEvidence";

  function asArray(value) {
    if (Array.isArray(value)) return value;
    if (value == null || value === "") return [];
    return [value];
  }

  function text(value) {
    if (value == null) return "";
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value).trim();
    if (Array.isArray(value)) return value.map(text).filter(Boolean).join("; ");
    if (typeof value === "object") {
      const preferred = ["title", "name", "role", "position", "company", "organization", "degree", "institution", "university", "description", "summary", "details", "technologies", "skills", "bullets", "achievements", "url", "repository"];
      const seen = new Set();
      const parts = [];
      for (const key of preferred) {
        if (Object.prototype.hasOwnProperty.call(value, key)) {
          const item = text(value[key]);
          if (item) parts.push(item);
          seen.add(key);
        }
      }
      for (const [key, item] of Object.entries(value)) {
        if (seen.has(key)) continue;
        const itemText = text(item);
        if (itemText) parts.push(itemText);
      }
      return parts.join(" | ").trim();
    }
    return "";
  }

  function normalize(value) {
    return text(value).toLowerCase().replace(/[^a-z0-9+#.\- ]+/g, " ").replace(/\s+/g, " ").trim();
  }

  function unique(values) {
    const seen = new Set();
    return values.map(text).filter(Boolean).filter(value => {
      const key = normalize(value);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, MAX_ITEMS);
  }

  function items(values, source, type) {
    return asArray(values).map((value, index) => {
      const content = text(value);
      return content ? { id: `${source}-${type}-${index + 1}`, type, source, content } : null;
    }).filter(Boolean).slice(0, MAX_ITEMS);
  }

  function extractSkills(resume) {
    return unique(asArray(resume.skills).map(item => {
      if (typeof item === "object") return item.name || item.skill || item.title || text(item);
      return item;
    }));
  }

  function makeEvidence(resume, analysis) {
    const r = resume && typeof resume === "object" ? resume : {};
    const a = analysis && typeof analysis === "object" ? analysis : {};
    const skills = extractSkills(r);
    const model = {
      version: VERSION,
      generatedAt: new Date().toISOString(),
      candidate: {
        name: text(r.name),
        summary: text(r.summary),
        contact: {
          email: text(r.email || r.contact?.email),
          phone: text(r.phone || r.contact?.phone),
          location: text(r.location || r.contact?.location),
          links: unique(asArray(r.links || r.urls || r.contact?.links))
        }
      },
      evidence: {
        skills: skills.map((skill, index) => ({ id: `skill-${index + 1}`, type: "skill", source: "resume", content: skill })),
        experience: items(r.experience, "resume", "experience"),
        projects: items(r.projects, "resume", "project"),
        education: items(r.education, "resume", "education"),
        certifications: items(r.certifications, "resume", "certification"),
        achievements: items(r.achievements, "resume", "achievement"),
        positions: items(r.positions, "resume", "position"),
        languages: items(r.languages, "resume", "language"),
        interests: items(r.interests, "resume", "interest")
      },
      externalEvidence: {
        github: normalizeExternal(a.githubAnalysis || a.github || r.github),
        linkedin: normalizeExternal(a.linkedinEvidence || a.linkedin || r.linkedin)
      },
      analysis: {
        atsScore: numberOrNull(a.resumeScore ?? a.atsScore ?? a.resumeScoreResult?.total),
        careerProfileScore: numberOrNull(a.careerProfileScore ?? a.careerProfileResult?.total),
        feedback: unique(asArray(a.feedback)),
        careerSections: a.careerSections || a.careerProfileResult?.sections || {},
        resumeSections: a.resumeScoreResult?.sections || {}
      }
    };

    model.derived = deriveSignals(model);
    return model;
  }

  function normalizeExternal(value) {
    if (!value) return { available: false, verified: false, items: [] };
    if (typeof value === "object") {
      return {
        available: value.available !== false,
        verified: value.verified !== false,
        items: unique([
          ...asArray(value.items),
          ...asArray(value.projectMatches),
          ...asArray(value.profile),
          ...asArray(value.metrics)
        ]).slice(0, MAX_ITEMS)
      };
    }
    return { available: true, verified: false, items: unique(asArray(value)) };
  }

  function numberOrNull(value) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null;
  }

  function deriveSignals(model) {
    const allResumeText = [
      model.candidate.summary,
      ...model.evidence.skills.map(x => x.content),
      ...model.evidence.experience.map(x => x.content),
      ...model.evidence.projects.map(x => x.content),
      ...model.evidence.education.map(x => x.content),
      ...model.evidence.certifications.map(x => x.content),
      ...model.evidence.achievements.map(x => x.content)
    ].join(" ");

    const normalized = normalize(allResumeText);
    const quantified = (allResumeText.match(/\b\d+(?:\.\d+)?\s*(?:%|percent|users?|clients?|projects?|months?|years?|x|k|m)\b/gi) || []).length;
    const links = model.candidate.contact.links.length;

    return {
      resumeTextLength: allResumeText.length,
      quantifiedEvidenceCount: quantified,
      sectionCounts: Object.fromEntries(Object.entries(model.evidence).map(([key, value]) => [key, Array.isArray(value) ? value.length : 0])),
      externalSourcesAvailable: ["github", "linkedin"].filter(key => model.externalEvidence[key].available),
      hasSummary: Boolean(model.candidate.summary),
      hasContactEmail: Boolean(model.candidate.contact.email),
      hasContactPhone: Boolean(model.candidate.contact.phone),
      hasExternalLinks: links > 0,
      keywordCount: new Set(normalized.split(" ").filter(Boolean)).size
    };
  }

  function buildJobEvidence(jobDescription) {
    const raw = text(jobDescription);
    if (!raw) return { version: VERSION, available: false, requiredSkills: [], preferredSkills: [], keywords: [], responsibilities: [] };

    const lines = raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const required = [];
    const preferred = [];
    const responsibilities = [];
    let mode = "general";

    lines.forEach(line => {
      const lower = normalize(line);
      if (/\b(required|must have|requirements|qualifications)\b/.test(lower)) mode = "required";
      else if (/\b(preferred|nice to have|good to have|bonus)\b/.test(lower)) mode = "preferred";
      else if (/\b(responsibilit|what you.ll do|role overview|duties)\b/.test(lower)) mode = "responsibility";
      else if (/^[\-•*]/.test(line)) {
        const value = line.replace(/^[\-•*]\s*/, "");
        if (mode === "required") required.push(value);
        else if (mode === "preferred") preferred.push(value);
        else if (mode === "responsibility") responsibilities.push(value);
      }
    });

    const knownSkills = [
      "javascript", "typescript", "python", "java", "c++", "react", "next.js", "node.js", "express", "fastapi", "django", "spring", "sql", "mongodb", "postgresql", "mysql", "aws", "azure", "gcp", "docker", "kubernetes", "git", "github", "rest api", "graphql", "pytorch", "tensorflow", "scikit-learn", "pandas", "figma", "html", "css", "tailwind", "machine learning", "deep learning", "data structures", "algorithms"
    ];
    const lowerRaw = normalize(raw);
    const detectedSkills = knownSkills.filter(skill => lowerRaw.includes(normalize(skill)));

    return {
      version: VERSION,
      available: true,
      requiredSkills: unique(required).slice(0, 50),
      preferredSkills: unique(preferred).slice(0, 50),
      responsibilities: unique(responsibilities).slice(0, 50),
      keywords: unique(detectedSkills).slice(0, 50)
    };
  }

  function matchJob(evidence, job) {
    const resumeSkills = new Set(evidence.evidence.skills.map(x => normalize(x.content)));
    const aliases = {
      "rest api": ["rest", "rest api", "api"],
      "data structures": ["data structures", "dsa"],
      "algorithms": ["algorithms", "dsa"],
      "next.js": ["next.js", "nextjs"],
      "node.js": ["node.js", "nodejs"],
      "scikit-learn": ["scikit-learn", "sklearn"]
    };
    function covered(skill) {
      const key = normalize(skill);
      if (resumeSkills.has(key)) return true;
      return (aliases[key] || []).some(alias => resumeSkills.has(alias));
    }
    function coverage(list) {
      const values = unique(list);
      const matched = values.filter(covered);
      return { total: values.length, matched: matched.length, missing: values.filter(x => !covered(x)), percentage: values.length ? Math.round((matched.length / values.length) * 100) : null };
    }
    const required = coverage(job.requiredSkills);
    const preferred = coverage(job.preferredSkills);
    const score = required.percentage == null ? (preferred.percentage || 0) : Math.round(required.percentage * 0.75 + (preferred.percentage || 0) * 0.25);
    return { score, required, preferred, matchedSkills: [...required.matched ? job.requiredSkills.filter(covered) : [], ...job.preferredSkills.filter(covered)], missingSkills: [...required.missing, ...preferred.missing] };
  }

  function publish(resume, analysis) {
    const model = makeEvidence(resume, analysis);
    window[ENGINE_KEY] = {
      version: VERSION,
      model,
      build: () => makeEvidence(window.resumeData || {}, window.latestATSResult || {}),
      buildJobEvidence,
      matchJob: job => matchJob(model, typeof job === "string" ? buildJobEvidence(job) : job),
      getSummary: () => ({
        version: model.version,
        skills: model.evidence.skills.length,
        experience: model.evidence.experience.length,
        projects: model.evidence.projects.length,
        education: model.evidence.education.length,
        certifications: model.evidence.certifications.length,
        externalSources: model.derived.externalSourcesAvailable,
        quantifiedEvidence: model.derived.quantifiedEvidenceCount
      })
    };

    window.dispatchEvent(new CustomEvent("goResume:evidence-ready", { detail: model }));
    return model;
  }

  function onAnalysisComplete(event) {
    const detail = event.detail || window.latestATSResult || {};
    publish(window.resumeData || {}, detail);
  }

  window.addEventListener("goResume:analysis-complete", onAnalysisComplete);

  // Expose the builder even before the first analysis so other modules can
  // build a model after injecting or updating resume data.
  window[ENGINE_KEY] = {
    version: VERSION,
    model: null,
    build: () => publish(window.resumeData || {}, window.latestATSResult || {}),
    buildJobEvidence,
    matchJob: job => {
      const model = window[ENGINE_KEY].model || publish(window.resumeData || {}, window.latestATSResult || {});
      return matchJob(model, typeof job === "string" ? buildJobEvidence(job) : job);
    },
    getSummary: () => {
      const model = window[ENGINE_KEY].model;
      return model ? {
        version: model.version,
        skills: model.evidence.skills.length,
        experience: model.evidence.experience.length,
        projects: model.evidence.projects.length,
        education: model.evidence.education.length,
        certifications: model.evidence.certifications.length,
        externalSources: model.derived.externalSourcesAvailable,
        quantifiedEvidence: model.derived.quantifiedEvidenceCount
      } : null;
    }
  };
})();
