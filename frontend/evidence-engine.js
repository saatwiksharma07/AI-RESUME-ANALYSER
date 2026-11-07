// GO RESUME — Unified Evidence Engine V1.4
// Single normalized evidence model for ATS, Job Match, Career Intelligence,
// GitHub/LinkedIn evidence and AI coaching.
(function installEvidenceEngine() {
  "use strict";

  const VERSION = "1.4.0";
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

  function normalizeExternal(value) {
    if (!value) return { available: false, verified: false, items: [] };
    if (typeof value === "object") {
      return {
        available: value.available !== false,
        verified: value.verified !== false,
        items: unique([...asArray(value.items), ...asArray(value.projectMatches), ...asArray(value.profile), ...asArray(value.metrics)]).slice(0, MAX_ITEMS)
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
    return {
      resumeTextLength: allResumeText.length,
      quantifiedEvidenceCount: quantified,
      sectionCounts: Object.fromEntries(Object.entries(model.evidence).map(([key, value]) => [key, Array.isArray(value) ? value.length : 0])),
      externalSourcesAvailable: ["github", "linkedin"].filter(key => model.externalEvidence[key].available),
      hasSummary: Boolean(model.candidate.summary),
      hasContactEmail: Boolean(model.candidate.contact.email),
      hasContactPhone: Boolean(model.candidate.contact.phone),
      hasExternalLinks: model.candidate.contact.links.length > 0,
      keywordCount: new Set(normalized.split(" ").filter(Boolean)).size
    };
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
          links: unique(asArray(r.links || r.urls || r.contact?.links || [r.linkedin, r.github]))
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

  function buildJobEvidence(jobDescription) {
    const raw = text(jobDescription);
    if (!raw) return { version: VERSION, available: false, requiredSkills: [], preferredSkills: [], keywords: [], responsibilities: [] };

    const lines = raw.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const required = [], preferred = [], responsibilities = [];
    let mode = "general";

    const knownSkills = [
      "javascript", "typescript", "python", "java", "c++", "c#", "go", "react", "next.js", "node.js",
      "express", "fastapi", "django", "spring", "sql", "mongodb", "postgresql", "mysql", "aws", "azure",
      "gcp", "docker", "kubernetes", "git", "github", "rest api", "graphql", "pytorch", "tensorflow",
      "scikit-learn", "pandas", "numpy", "figma", "html", "css", "tailwind", "machine learning",
      "deep learning", "data structures", "algorithms", "generative ai", "llm", "rag", "testing", "linux", "ci/cd"
    ];

    const aliases = {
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
      "ci/cd": ["ci/cd", "cicd", "continuous integration", "continuous delivery", "github actions"],
      gcp: ["gcp", "google cloud", "google cloud platform"],
      aws: ["aws", "amazon web services"],
      azure: ["azure", "microsoft azure"],
      postgresql: ["postgresql", "postgres"],
      mongodb: ["mongodb", "mongo db"],
      kubernetes: ["kubernetes", "k8s"],
      "scikit-learn": ["scikit-learn", "scikit learn", "sklearn"]
    };

    const skillPresent = (line, skill) => {
      const source = normalize(line);
      const candidates = aliases[skill] || [skill];
      return candidates.some(alias => {
        const needle = normalize(alias);
        if (!needle) return false;
        return (" " + source + " ").includes(" " + needle + " ");
      });
    };

    const headingMode = line => {
      // Accept plain text, Markdown headings, bold headings and numbered headings.
      // ChatGPT/Docs copies can preserve markers such as "###" or "**...**".
      const heading = line
        .replace(/^\s*#{1,6}\s*/, "")
        .replace(/^[\-•*\d.)\s]+/, "")
        .replace(/^\*+|\*+$/g, "")
        .replace(/^_+|_+$/g, "")
        .replace(/[:：]\s*$/, "")
        .trim();
      if (/^(required|requirements|required qualifications|required skills|required experience|must have|mandatory|minimum qualifications)$/i.test(heading)) return "required";
      if (/^(preferred|preferred qualifications|preferred skills|nice to have|nice-to-have|bonus|plus|optional|desired qualifications)$/i.test(heading)) return "preferred";
      if (/^(responsibilities|responsibility|what you.?ll do|what you will do|key responsibilities|duties|role responsibilities)$/i.test(heading)) return "responsibility";
      return null;
    };

    lines.forEach(line => {
      const heading = headingMode(line);
      if (heading) {
        mode = heading;
        return;
      }

      const content = line.replace(/^[\-•*\d.)\s]+/, "").trim();
      if (!content) return;

      const detected = knownSkills.filter(skill => skillPresent(content, skill));
      if (mode === "required") {
        required.push(...detected);
      } else if (mode === "preferred") {
        preferred.push(...detected);
      } else if (mode === "responsibility") {
        responsibilities.push(content);
      }
    });

    // Some JDs put requirements inline rather than under a clean heading.
    // Detect explicit requirement language without changing the surrounding
    // section state, so formatted and plain-text JDs behave consistently.
    lines.forEach(line => {
      const content = line.replace(/^[\-•*\d.)\s]+/, "").trim();
      const detected = knownSkills.filter(skill => skillPresent(content, skill));
      if (/\b(required|must have|mandatory|minimum)\b/i.test(content)) required.push(...detected);
      if (/\b(preferred|nice to have|bonus|optional|plus)\b/i.test(content)) preferred.push(...detected);
    });

    const lowerRaw = normalize(raw);
    const detectedSkills = knownSkills.filter(skill => skillPresent(lowerRaw, skill));

    return {
      version: VERSION,
      available: true,
      requiredSkills: unique(required).slice(0, 50),
      preferredSkills: unique(preferred).slice(0, 50),
      responsibilities: unique(responsibilities).slice(0, 50),
      keywords: unique(detectedSkills).slice(0, 50)
    };
  }

  function aliasesFor(skill) {
    const key = normalize(skill);
    const aliases = {
      "rest api": ["rest api", "rest apis", "restful api", "restful apis"],
      "data structures": ["data structures", "dsa"],
      "algorithms": ["algorithms", "dsa"],
      "next.js": ["next.js", "nextjs"],
      "node.js": ["node.js", "nodejs"],
      "scikit-learn": ["scikit-learn", "sklearn"],
      "javascript": ["javascript", "js", "ecmascript"],
      "typescript": ["typescript", "ts"],
      "machine learning": ["machine learning", "machine-learning", "ml"],
      "gcp": ["gcp", "google cloud", "google cloud platform"],
      "aws": ["aws", "amazon web services"],
      "azure": ["azure", "microsoft azure"],
      "postgresql": ["postgresql", "postgres"],
      "kubernetes": ["kubernetes", "k8s"],
      "mongodb": ["mongodb", "mongo db"],
      "generative ai": ["generative ai", "generative artificial intelligence"],
      "large language model": ["llm", "large language model", "large language models"]
    };
    return aliases[key] || [key];
  }

  function resumeCorpus(model) {
    return [model.candidate.summary, ...Object.values(model.evidence).flatMap(value => Array.isArray(value) ? value.map(item => item.content) : [])].join(" ");
  }

  function sectionContains(model, sectionNames, skill) {
    const aliases = aliasesFor(skill);
    const source = normalize(sectionNames.flatMap(name => {
      if (name === "summary") return [model.candidate.summary];
      const section = model.evidence[name];
      return Array.isArray(section) ? section.map(item => item.content) : [];
    }).join(" "));
    return aliases.some(alias => {
      const needle = normalize(alias);
      return needle && (` ${source} `).includes(` ${needle} `);
    });
  }

  // A listed keyword is a signal, not proof of proficiency. Give the strongest
  // credit to skills supported by projects/experience and partial credit to
  // skills appearing only in summary, skills, education or other resume sections.
  const EVIDENCE_WEIGHTS = Object.freeze({ demonstrated: 1, mentioned: 0.5, missing: 0 });

  function classifySkillEvidence(model, skill) {
    if (sectionContains(model, ["experience", "projects"], skill)) return "demonstrated";
    if (sectionContains(model, ["summary", "skills", "education", "certifications", "achievements", "positions", "languages", "interests"], skill)) return "mentioned";
    return "missing";
  }

  function matchJob(evidence, job) {
    const required = unique(job?.requiredSkills || job?.required || job?.requirements?.required || []);
    const preferred = unique(job?.preferredSkills || job?.preferred || job?.requirements?.preferred || []);
    const coverage = list => {
      const classified = list.map(skill => ({ skill, evidence: classifySkillEvidence(evidence, skill) }));
      const demonstrated = classified.filter(item => item.evidence === "demonstrated").length;
      const mentioned = classified.filter(item => item.evidence === "mentioned").length;
      const missing = classified.filter(item => item.evidence === "missing").map(item => item.skill);
      const weightedPoints = classified.reduce((sum, item) => sum + EVIDENCE_WEIGHTS[item.evidence], 0);
      return {
        total: list.length,
        matched: demonstrated + mentioned,
        demonstrated,
        mentioned,
        missingCount: missing.length,
        missing,
        percentage: list.length ? Math.round(weightedPoints / list.length * 100) : null
      };
    };
    const r = coverage(required), p = coverage(preferred);
    let score;
    if (r.percentage == null) score = p.percentage ?? 0;
    else if (p.percentage == null) score = r.percentage;
    else score = Math.round(r.percentage * .75 + p.percentage * .25);
    const all = [...required, ...preferred];
    return {
      score,
      required: r,
      preferred: p,
      matchedSkills: all.filter(skill => classifySkillEvidence(evidence, skill) !== "missing"),
      missingSkills: [...r.missing, ...p.missing],
      evidenceBreakdown: {
        demonstrated: all.filter(skill => classifySkillEvidence(evidence, skill) === "demonstrated"),
        mentioned: all.filter(skill => classifySkillEvidence(evidence, skill) === "mentioned"),
        missing: [...r.missing, ...p.missing]
      }
    };
  }

  function publish(resume, analysis) {
    const model = makeEvidence(resume, analysis);
    const api = {
      version: VERSION,
      model,
      build: () => { const next = makeEvidence(window.resumeData || {}, window.latestATSResult || {}); api.model = next; return next; },
      buildJobEvidence,
      matchJob: job => matchJob(api.model || makeEvidence(window.resumeData || {}, window.latestATSResult || {}), typeof job === "string" ? buildJobEvidence(job) : job),
      getSummary: () => ({ version: api.model.version, skills: api.model.evidence.skills.length, experience: api.model.evidence.experience.length, projects: api.model.evidence.projects.length, education: api.model.evidence.education.length, certifications: api.model.evidence.certifications.length, externalSources: api.model.derived.externalSourcesAvailable, quantifiedEvidence: api.model.derived.quantifiedEvidenceCount })
    };
    window[ENGINE_KEY] = api;
    window.dispatchEvent(new CustomEvent("goResume:evidence-ready", { detail: model }));
    return model;
  }

  function onAnalysisComplete(event) { publish(window.resumeData || {}, event.detail || window.latestATSResult || {}); }
  window.addEventListener("goResume:analysis-complete", onAnalysisComplete);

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
      if (!model) return null;
      return { version: model.version, skills: model.evidence.skills.length, experience: model.evidence.experience.length, projects: model.evidence.projects.length, education: model.evidence.education.length, certifications: model.evidence.certifications.length, externalSources: model.derived.externalSourcesAvailable, quantifiedEvidence: model.derived.quantifiedEvidenceCount };
    }
  };
})();
