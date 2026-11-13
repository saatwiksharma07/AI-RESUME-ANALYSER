// GO RESUME — JOB MATCH ENGINE V8
// Explainable resume-to-JD matching with section awareness, skill equivalence,
// evidence strength, and bounded external evidence.
(function () {
  "use strict";

  const SKILLS = [
    ["python", ["python"]], ["java", ["java"]], ["javascript", ["javascript", "js", "ecmascript"]],
    ["typescript", ["typescript", "ts"]], ["c++", ["c++", "cpp"]], ["c#", ["c#", "c sharp"]],
    ["go", ["golang", "go language"]], ["rust", ["rust"]], ["php", ["php"]], ["sql", ["sql"]],
    ["html", ["html", "html5"]], ["css", ["css", "css3"]], ["react", ["react", "reactjs", "react.js"]],
    ["next.js", ["next.js", "nextjs", "next js"]], ["node.js", ["node.js", "nodejs", "node js"]],
    ["express", ["express", "expressjs"]], ["fastapi", ["fastapi"]], ["django", ["django"]], ["flask", ["flask"]],
    ["spring", ["spring", "spring boot"]], ["angular", ["angular"]], ["vue", ["vue", "vue.js", "vuejs"]],
    ["tailwind", ["tailwind", "tailwind css"]], ["docker", ["docker"]], ["kubernetes", ["kubernetes", "k8s"]],
    ["aws", ["aws", "amazon web services"]], ["azure", ["azure", "microsoft azure"]], ["gcp", ["gcp", "google cloud", "google cloud platform"]],
    ["mongodb", ["mongodb", "mongo db"]], ["postgresql", ["postgresql", "postgres"]], ["mysql", ["mysql"]], ["redis", ["redis"]],
    ["git", ["git"]], ["github", ["github"]], ["tensorflow", ["tensorflow"]], ["pytorch", ["pytorch"]],
    ["scikit-learn", ["scikit-learn", "scikit learn"]], ["pandas", ["pandas"]], ["numpy", ["numpy"]], ["opencv", ["opencv"]],
    ["nlp", ["nlp", "natural language processing"]], ["llm", ["llm", "llms", "large language model", "large language models"]],
    ["rag", ["rag", "retrieval augmented generation", "retrieval-augmented generation"]], ["faiss", ["faiss"]],
    ["machine learning", ["machine learning", "machine-learning", "ml"]], ["deep learning", ["deep learning"]],
    ["generative ai", ["generative ai", "generative artificial intelligence"]],
    ["rest api", ["rest api", "rest apis", "restful api", "restful apis"]],
    ["graphql", ["graphql"]], ["linux", ["linux"]], ["firebase", ["firebase"]], ["vercel", ["vercel"]],
    ["data structures", ["data structures", "data structure", "dsa"]], ["algorithms", ["algorithms", "algorithm", "dsa"]],
    ["testing", ["testing", "unit testing", "integration testing", "jest", "pytest"]],
    ["ci/cd", ["ci/cd", "cicd", "continuous integration", "continuous delivery", "github actions", "jenkins"]]
  ];

  const SOFT = ["communication", "leadership", "teamwork", "collaboration", "problem solving", "analytical", "adaptability", "time management", "presentation", "interpersonal"];
  const STOP = new Set(["the","and","for","with","from","that","this","you","your","are","our","will","have","has","their","they","them","into","using","used","work","working","role","team","job","candidate","experience","years","year","strong","good","excellent","looking","ability","skills","knowledge","including","such","must","should","responsible","responsibilities","required","preferred","about","join","company","position","development","develop","build","based","also","across","within","through","provide","support","ensure","least","plus","like","would","could","able","well","may","can","who","what","where","when","how","need","needs","seeking"]);

  const arr = v => Array.isArray(v) ? v : (v ? [v] : []);
  const text = v => typeof v === "string" ? v : (v && typeof v === "object" ? [v.title,v.name,v.role,v.company,v.degree,v.institution,v.field,v.description,v.duration,v.date,v.dates,...arr(v.technologies)].filter(Boolean).join(" ") : "");
  const corpus = (r, fields) => fields.flatMap(k => arr(r[k])).map(text).filter(Boolean).join(" ");
  const norm = v => String(v || "").toLowerCase().replace(/[^a-z0-9+#/]+/g, " ").replace(/\s+/g, " ").trim();

  function has(source, alias) {
    const s = " " + norm(source) + " ";
    const a = norm(alias);
    if (!a) return false;
    if (a === "go") return /\bgo\b|\bgolang\b/i.test(source || "");
    if (a === "c++") return /(^|[^a-z0-9])c\s*\+\s*\+([^a-z0-9]|$)/i.test(source || "");
    if (a === "c#") return /(^|[^a-z0-9])c\s*#([^a-z0-9]|$)/i.test(source || "");
    return s.includes(" " + a + " ");
  }

  function aliases(name) {
    const item = SKILLS.find(x => x[0] === name);
    return item ? item[1] : [name];
  }
  function skillHit(source, name) { return aliases(name).some(a => has(source, a)); }
  function detectSkills(job) { return SKILLS.map(x => x[0]).filter(name => skillHit(job, name)); }

  function headerType(line) {
    const s = String(line || "").replace(/^[-*•\d.)\s]+/, "").trim();
    if (/^(required|requirements|required qualifications|required skills|must have|minimum qualifications)\s*:?[\s-]*$/i.test(s)) return "required";
    if (/^(preferred|preferred qualifications|nice to have|bonus|plus|optional)\s*:?[\s-]*$/i.test(s)) return "preferred";
    if (/^(responsibilities|what you.?ll do|what you will do|about the role|description|overview|what we offer|benefits|education)\s*:?[\s-]*$/i.test(s)) return "neutral";
    return null;
  }

  function extractRequirements(job) {
    const lines = String(job || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    let section = "neutral";
    const buckets = { required: [], preferred: [], neutral: [] };
    lines.forEach(line => { const h = headerType(line); if (h) { section = h; buckets[h].push(line); } else buckets[section].push(line); });
    const requiredInline = lines.filter(x => /\b(required|must have|mandatory|must be proficient|minimum)\b/i.test(x)).join(" ");
    const preferredInline = lines.filter(x => /\b(preferred|nice to have|bonus|plus|optional)\b/i.test(x)).join(" ");
    const skills = detectSkills(job).map(name => {
      let priority = "neutral";
      if (skillHit(buckets.required.join(" "), name) || skillHit(requiredInline, name)) priority = "required";
      else if (skillHit(buckets.preferred.join(" "), name) || skillHit(preferredInline, name)) priority = "preferred";
      return { name, priority };
    });
    const freq = {};
    norm(job).split(" ").forEach(w => { if (w.length >= 4 && !STOP.has(w) && !/^\d+$/.test(w)) freq[w] = (freq[w] || 0) + 1; });
    const keywords = Object.entries(freq).sort((a,b) => b[1] - a[1]).slice(0, 30).map(x => x[0]);
    const yearMatches = [...String(job).matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:relevant\s+|professional\s+|industry\s+)?experience/gi)].map(x => Number(x[1]));
    const educationRequired = /\b(bachelor'?s?|master'?s?|b\.?tech|m\.?tech|b\.?e\.?|m\.?e\.?|bca|mca|degree|diploma|computer science|information technology)\b/i.test(job);
    const softSkills = SOFT.filter(s => has(job, s));
    const titleLine = lines.find(x => /^(job title|position|role)\s*:/i.test(x));
    return { technologies: skills, keywords, requiredYears: yearMatches.length ? Math.max.apply(null, yearMatches) : null, educationRequired, softSkills, title: titleLine ? titleLine.replace(/^(job title|position|role)\s*:\s*/i, "").trim() : (lines[0] || "Target role"), requiredText: buckets.required.join(" "), preferredText: buckets.preferred.join(" "), neutralText: buckets.neutral.join(" ") };
  }

  function resumeData() {
    const live = window.resumeData && typeof window.resumeData === "object" ? window.resumeData : {};
    const captured = window.getCapturedResumeForJobMatch ? window.getCapturedResumeForJobMatch() : {};
    const r = Object.assign({}, captured, live);
    ["skills","experience","projects","education","certifications","achievements","languages"].forEach(k => { r[k] = arr(live[k] && live[k].length ? live[k] : captured[k]); });
    return r;
  }
  function allText(r) { return [r.summary,r.name,r.email,r.phone,r.linkedin,r.github,corpus(r,["skills","languages","certifications","achievements","education","experience","projects"])].filter(Boolean).join(" "); }

  function evidence(name, r) {
    const skillText = corpus(r,["skills"]), expText = corpus(r,["experience"]), projectText = corpus(r,["projects"]), full = allText(r);
    const skill = skillHit(skillText, name), experience = skillHit(expText, name), project = skillHit(projectText, name), general = skillHit(full, name);
    let level = "missing";
    if (experience || project) level = "demonstrated";
    else if (skill || general) level = "mentioned";
    return { name, level, skill, experience, project };
  }

  function yearsInResume(r) {
    const source = corpus(r,["experience"]);
    const direct = [...source.matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/gi)].map(x => Number(x[1]));
    if (direct.length) return Math.max.apply(null, direct);
    let months = 0;
    arr(r.experience).forEach(item => { const s = text(item); const y = s.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/i); const m = s.match(/(\d+)\s*(?:months?|mos?)/i); if (y) months += Number(y[1]) * 12; else if (m) months += Number(m[1]); });
    return months ? Math.round(months / 12 * 10) / 10 : null;
  }

  function educationScore(req, r) { if (!req.educationRequired) return 100; return arr(r.education).length ? 100 : 0; }
  function keywordCoverage(req, r) { const source = allText(r); const matched = req.keywords.filter(k => has(source, k)); return { score: req.keywords.length ? Math.round(matched.length / req.keywords.length * 100) : 50, matched }; }

  const CONTEXT_SIGNALS = [
    ["backend", ["backend", "server", "api", "service"]],
    ["database", ["database", "databases", "sql", "postgresql", "mongodb", "mysql"]],
    ["development", ["software development", "software engineer", "developer", "development", "application"]],
    ["scalability", ["scalable", "scalability", "scale"]],
    ["code quality", ["clean code", "clean", "maintainable", "maintenance"]],
    ["collaboration", ["collaborate", "collaboration", "team", "cross functional", "cross-functional"]],
    ["deployment", ["deploy", "deployed", "deployment", "production"]]
  ];

  const PROJECT_SIGNALS = [
    ["build", ["built", "build", "developed", "created", "implemented", "engineered"]],
    ["application", ["application", "platform", "system", "web app", "website", "service"]],
    ["api", ["api", "apis", "backend", "server"]],
    ["deployment", ["deployed", "deployment", "production", "live demo", "hosted"]],
    ["impact", ["users", "performance", "latency", "accuracy", "scale", "improved", "reduced", "increased"]],
    ["architecture", ["architecture", "pipeline", "integration", "database", "authentication"]]
  ];

  function contextCoverage(jobText, resumeText) {
    const job = norm(jobText), resume = norm(resumeText);
    const active = CONTEXT_SIGNALS.filter(x => x[1].some(a => has(job, a)));
    if (!active.length) return 0;
    const matched = active.filter(x => x[1].some(a => has(resume, a))).length;
    return Math.round(matched / active.length * 100);
  }

  function projectQuality(source) {
    const value = String(source || "");
    if (!value.trim()) return 0;
    const active = PROJECT_SIGNALS.filter(x => x[1].some(a => has(value, a)));
    if (!active.length) return 25;
    const matched = active.filter(x => x[1].some(a => has(value, a))).length;
    const lengthBonus = value.length >= 350 ? 15 : value.length >= 180 ? 8 : 0;
    return Math.min(100, Math.round((matched / active.length) * 85 + lengthBonus));
  }

  function weightedSkillCoverage(req, source) {
    if (!req.technologies.length) return 50;
    let total = 0, matched = 0;
    req.technologies.forEach(x => {
      const weight = x.priority === "required" ? 1 : x.priority === "preferred" ? 0.65 : 0.5;
      total += weight;
      if (skillHit(source, x.name)) matched += weight;
    });
    return total ? Math.round(matched / total * 100) : 50;
  }

  function calculate(job, r) {
    const req = extractRequirements(job);
    const tech = req.technologies.map(x => Object.assign({}, x, evidence(x.name, r)));
    const required = tech.filter(x => x.priority === "required"), preferred = tech.filter(x => x.priority === "preferred"), neutral = tech.filter(x => x.priority === "neutral");
    const strength = x => x.level === "demonstrated" ? 100 : x.level === "mentioned" ? 65 : 0;
    const average = list => list.length ? Math.round(list.reduce((sum,x) => sum + strength(x), 0) / list.length) : 50;
    const requiredScore = average(required), preferredScore = average(preferred), neutralScore = average(neutral);
    const technical = Math.round(requiredScore * 0.70 + preferredScore * 0.20 + neutralScore * 0.10);

    const expText = corpus(r,["experience"]), projectText = corpus(r,["projects"]);
    const expSkillCoverage = weightedSkillCoverage(req, expText);
    const projectSkillCoverage = weightedSkillCoverage(req, projectText);
    const expContext = contextCoverage(req.neutralText, expText);
    const projectContext = contextCoverage(req.neutralText, projectText);
    const projectQualityScore = projectQuality(projectText);
    const experienceRelevance = Math.round(expSkillCoverage * 0.70 + expContext * 0.30);
    const projectRelevance = Math.round(projectSkillCoverage * 0.55 + projectContext * 0.25 + projectQualityScore * 0.20);

    const resumeYears = yearsInResume(r);
    const experienceRequirement = req.requiredYears == null ? (resumeYears == null ? 70 : 100) : (resumeYears == null ? 0 : Math.min(100, Math.round(resumeYears / req.requiredYears * 100)));
    const edu = educationScore(req, r), kw = keywordCoverage(req, r), softMatched = req.softSkills.filter(s => has(allText(r), s));
    const soft = req.softSkills.length ? Math.round(softMatched.length / req.softSkills.length * 100) : 70;
    const g = window.latestATSResult && window.latestATSResult.githubAnalysis, l = window.linkedinEvidence;
    const github = g && g.available && g.verified !== false ? Math.round(Math.min(100, Math.max(0, (Number(g.score) || 0) / Math.max(1, Number(g.maxScore) || 3) * 100))) : 0;
    const linkedin = l && l.available && l.verified !== false ? Math.round(Math.min(100, Math.max(0, (Number(l.score) || 0) / Math.max(1, Number(l.maxScore) || 10) * 100))) : 0;
    const score = Math.max(0, Math.min(100, Math.round(technical * 0.40 + experienceRelevance * 0.15 + projectRelevance * 0.10 + experienceRequirement * 0.10 + edu * 0.05 + kw.score * 0.10 + soft * 0.05 + github * 0.03 + linkedin * 0.02)));
    const missing = tech.filter(x => x.level === "missing").map(x => x.name), requiredMissing = required.filter(x => x.level === "missing").map(x => x.name);
    const recommendations = [];
    requiredMissing.slice(0,8).forEach(x => recommendations.push("Missing required skill: " + x + ". Add truthful evidence if you actually have it."));
    if (preferred.some(x => x.level === "missing")) recommendations.push("Strengthen preferred-skill evidence where it is relevant to your real experience.");
    if (experienceRelevance < 70) recommendations.push("Make relevant experience bullets explicitly connect your work to the job requirements and measurable outcomes.");
    if (projectRelevance < 70) recommendations.push("Highlight projects that use the required stack and explain what you built, deployed or improved.");
    return { score, title: req.title, requiredCount: required.length, preferredCount: preferred.length, demonstratedCount: tech.filter(x => x.level === "demonstrated").length, missingCount: missing.length, missing, requirements: tech, requiredMissing, recommendations, breakdown: { technical, experience: experienceRelevance, projects: projectRelevance, experienceRequirement, education: edu, keywords: kw.score, softSkills: soft, github }, keywordMatches: kw.matched };
  }

  function render(result) {
    const root = document.getElementById("jobMatchResult"); if (!root) return;
    const esc = s => String(s || "").replace(/[&<>'"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;","\"":"&quot;"}[c]));
    const label = x => x.level.charAt(0).toUpperCase() + x.level.slice(1);
    const cards = [["technical","Technical Fit","40%"],["experience","Experience","15%"],["projects","Projects","10%"],["experienceRequirement","Experience Requirement","10%"],["education","Education","5%"],["keywords","Keywords","10%"],["softSkills","Soft Skills","5%"],["github","GitHub Evidence","3%"]];
    root.innerHTML = `<div class="job-match-score">${result.score}<span>/100</span></div><div class="job-match-label">Job Match Score · ${esc(result.title)}</div><div class="job-match-summary"><span>${result.requiredCount} required</span><span>${result.preferredCount} preferred</span><span>${result.demonstratedCount} demonstrated</span><span>${result.missingCount} missing</span></div><div class="job-match-grid">${cards.map(([k,n,w]) => `<div><strong>${result.breakdown[k]}%</strong><span>${n} · ${w}</span></div>`).join("")}</div><h4>Missing Skills</h4>${result.missing.length ? `<div class="job-match-muted">${result.missing.map(esc).join(", ")}</div>` : `<div class="job-match-muted">No missing technical requirements detected.</div>`}<h4>Technical Requirements</h4>${result.requirements.map(x => `<div class="job-match-row"><div><strong>${esc(x.name)}</strong> <small>${esc(x.priority)}</small></div><strong class="status-${x.level}">${label(x)}</strong></div>`).join("")}<h4>What to improve</h4>${result.recommendations.length ? `<ul>${result.recommendations.map(esc).map(x => `<li>${x}</li>`).join("")}</ul>` : `<div class="job-match-muted">Your current evidence covers the detected requirements well.</div>`}`;
    root.classList.add("visible");
  }

  function run() {
    const input = document.getElementById("jobDescriptionInput"), status = document.getElementById("jobMatchStatus");
    if (!input || !status) return;
    const job = input.value.trim();
    if (!job) { status.textContent = "Paste a complete job description first."; return; }
    const r = resumeData();
    if (!Object.keys(r).length) { status.textContent = "Your resume must be analyzed first."; return; }
    // Legacy fallback must not publish a numeric score for either/or JD skills.
    if (window.goResumeJobRequirements?.parse(job)?.unsupportedAlternatives) {
      window.latestJobMatchResult = null;
      const root = document.getElementById("jobMatchResult");
      if (root) {
        root.textContent = "This JD contains alternative skill requirements. Review the options manually; an automatic match score is unavailable.";
        root.classList.add("visible");
      }
      status.textContent = "Alternative skill requirements need manual review. No match score calculated.";
      return;
    }
    const result = calculate(job, r);
    window.latestJobMatchResult = result;
    render(result);
    status.textContent = "Job match calculated: " + result.score + "/100 from resume/JD evidence.";
  }

  // The modern Intelligence renderer and Evidence Bridge own finalized match
  // state. This legacy document listener runs after the modern button handler,
  // so it must never overwrite a modern result with obsolete requirement data.
  // Keep V8 as fallback only when the modern panel is not available.
  document.addEventListener("click", e => {
    if (e.target && e.target.id === "jobMatchBtn" && !document.getElementById("jobMatchV2")) run();
  });
  window.calculateJobMatchV8 = calculate;
})();
