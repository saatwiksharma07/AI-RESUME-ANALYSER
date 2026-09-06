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
    ["rest api", ["rest api", "rest apis", "restful api", "restful apis", "restful apis"]],
    ["graphql", ["graphql"]], ["linux", ["linux"]], ["firebase", ["firebase"]], ["vercel", ["vercel"]],
    ["data structures", ["data structures", "data structure", "dsa"]], ["algorithms", ["algorithms", "algorithm", "dsa"]],
    ["testing", ["testing", "unit testing", "integration testing", "jest", "pytest"]],
    ["ci/cd", ["ci/cd", "cicd", "continuous integration", "continuous delivery", "github actions", "jenkins"]],
    ["cloud", ["cloud computing", "cloud platform", "aws", "azure", "gcp"]]
  ];

  const SOFT = ["communication", "leadership", "teamwork", "collaboration", "problem solving", "analytical", "adaptability", "time management", "presentation", "interpersonal"];
  const STOP = new Set(["the","and","for","with","from","that","this","you","your","are","our","will","have","has","their","they","them","into","using","used","work","working","role","team","job","candidate","experience","years","year","strong","good","excellent","looking","ability","skills","knowledge","including","such","must","should","responsible","responsibilities","required","preferred","about","join","company","position","development","develop","build","based","also","across","within","through","provide","support","ensure","least","plus","like","would","could","able","well","may","can","who","what","where","when","how","need","needs","seeking","our","their"]);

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
    lines.forEach(line => {
      const h = headerType(line);
      if (h) { section = h; buckets[h].push(line); } else buckets[section].push(line);
    });

    const requiredInline = lines.filter(x => /\b(required|must have|mandatory|must be proficient|minimum)\b/i.test(x)).join(" ");
    const preferredInline = lines.filter(x => /\b(preferred|nice to have|bonus|plus|optional)\b/i.test(x)).join(" ");
    const skills = detectSkills(job).map(name => {
      let priority = "neutral";
      if (skillHit(buckets.required.join(" "), name) || skillHit(requiredInline, name)) priority = "required";
      else if (skillHit(buckets.preferred.join(" "), name) || skillHit(preferredInline, name)) priority = "preferred";
      return { name, priority };
    });

    const freq = {};
    norm(job).split(" ").forEach(w => {
      if (w.length >= 4 && !STOP.has(w) && !/^\d+$/.test(w)) freq[w] = (freq[w] || 0) + 1;
    });
    const keywords = Object.entries(freq).sort((a,b) => b[1] - a[1]).slice(0, 30).map(x => x[0]);
    const yearMatches = [...String(job).matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:relevant\s+|professional\s+|industry\s+)?experience/gi)].map(x => Number(x[1]));
    const educationRequired = /\b(bachelor'?s?|master'?s?|b\.?tech|m\.?tech|b\.?e\.?|m\.?e\.?|bca|mca|degree|diploma|computer science|information technology)\b/i.test(job);
    const softSkills = SOFT.filter(s => has(job, s));
    const titleLine = lines.find(x => /^(job title|position|role)\s*:/i.test(x));
    return {
      technologies: skills,
      keywords,
      requiredYears: yearMatches.length ? Math.max.apply(null, yearMatches) : null,
      educationRequired,
      softSkills,
      title: titleLine ? titleLine.replace(/^(job title|position|role)\s*:\s*/i, "").trim() : (lines[0] || "Target role"),
      requiredText: buckets.required.join(" "),
      preferredText: buckets.preferred.join(" ")
    };
  }

  function resumeData() {
    const live = window.resumeData && typeof window.resumeData === "object" ? window.resumeData : {};
    const captured = window.getCapturedResumeForJobMatch ? window.getCapturedResumeForJobMatch() : {};
    const r = Object.assign({}, captured, live);
    ["skills","experience","projects","education","certifications","achievements","languages"].forEach(k => {
      r[k] = arr(live[k] && live[k].length ? live[k] : captured[k]);
    });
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
    arr(r.experience).forEach(item => {
      const s = text(item);
      const y = s.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/i);
      const m = s.match(/(\d+)\s*(?:months?|mos?)/i);
      if (y) months += Number(y[1]) * 12;
      else if (m) months += Number(m[1]);
    });
    return months ? Math.round(months / 12 * 10) / 10 : null;
  }

  function educationScore(req, r) {
    if (!req.educationRequired) return 100;
    return arr(r.education).length ? 100 : 0;
  }

  function keywordCoverage(req, r) {
    const source = allText(r);
    const matched = req.keywords.filter(k => has(source, k));
    return { score: req.keywords.length ? Math.round(matched.length / req.keywords.length * 100) : 50, matched };
  }

  function calculate(job, r) {
    const req = extractRequirements(job);
    const tech = req.technologies.map(x => Object.assign({}, x, evidence(x.name, r)));
    const required = tech.filter(x => x.priority === "required");
    const preferred = tech.filter(x => x.priority === "preferred");
    const neutral = tech.filter(x => x.priority === "neutral");
    const strength = x => x.level === "demonstrated" ? 100 : x.level === "mentioned" ? 65 : 0;
    const average = list => list.length ? Math.round(list.reduce((sum,x) => sum + strength(x), 0) / list.length) : 50;

    const requiredScore = average(required);
    const preferredScore = average(preferred);
    const neutralScore = average(neutral);
    const technical = Math.round(requiredScore * 0.70 + preferredScore * 0.20 + neutralScore * 0.10);

    const expText = corpus(r,["experience"]), projectText = corpus(r,["projects"]);
    const expHits = req.technologies.filter(x => skillHit(expText, x.name)).length;
    const projectHits = req.technologies.filter(x => skillHit(projectText, x.name)).length;
    const experienceRelevance = req.technologies.length ? Math.round(expHits / req.technologies.length * 100) : (expText ? 70 : 0);
    const projectRelevance = req.technologies.length ? Math.round(projectHits / req.technologies.length * 100) : (projectText ? 70 : 0);

    const resumeYears = yearsInResume(r);
    const experienceRequirement = req.requiredYears == null ? (resumeYears == null ? 70 : 100) : (resumeYears == null ? 0 : Math.min(100, Math.round(resumeYears / req.requiredYears * 100)));
    const edu = educationScore(req, r);
    const kw = keywordCoverage(req, r);
    const softMatched = req.softSkills.filter(s => has(allText(r), s));
    const soft = req.softSkills.length ? Math.round(softMatched.length / req.softSkills.length * 100) : 70;

    const g = window.latestATSResult && window.latestATSResult.githubAnalysis;
    const l = window.linkedinEvidence;
    const github = g && g.available && g.verified !== false ? Math.round(Math.min(100, Math.max(0, (Number(g.score) || 0) / Math.max(1, Number(g.maxScore) || 3) * 100))) : 0;
    const linkedin = l && l.available && l.verified !== false ? Math.round(Math.min(100, Math.max(0, (Number(l.score) || 0) / Math.max(1, Number(l.maxScore) || 10) * 100))) : 0;

    const score = Math.max(0, Math.min(100, Math.round(
      technical * 0.40 + experienceRelevance * 0.15 + projectRelevance * 0.10 +
      experienceRequirement * 0.10 + edu * 0.05 + kw.score * 0.10 + soft * 0.05 + github * 0.03 + linkedin * 0.02
    )));

    const missing = tech.filter(x => x.level === "missing").map(x => x.name);
    const requiredMissing = required.filter(x => x.level === "missing").map(x => x.name);
    const recommendations = [];
    requiredMissing.slice(0,8).forEach(x => recommendations.push("Missing required skill: " + x + ". Add truthful evidence if you actually have it."));
    if (preferred.some(x => x.level === "missing")) recommendations.push("Strengthen preferred-skill evidence where it is relevant to your real experience.");
    if (req.requiredYears != null && experienceRequirement < 100) recommendations.push("The job asks for about " + req.requiredYears + "+ years of experience; your resume shows " + (resumeYears == null ? "no clear duration" : "about " + resumeYears + " years") + ".");
    if (experienceRelevance < 60 && arr(r.experience).length) recommendations.push("Make relevant experience bullets explicitly connect your work to the job requirements and measurable outcomes.");
    if (projectRelevance < 60 && arr(r.projects).length) recommendations.push("Highlight projects that use the required stack and explain what you built, deployed or improved.");
    if (kw.score < 60) recommendations.push("Use important job terminology naturally where it truthfully describes your existing experience; avoid keyword stuffing.");

    return {
      score, maxScore: 100, title: req.title, requirements: req, technologies: tech,
      matchedKeywords: kw.matched, missingTechnologies: missing, requiredMissing,
      breakdown: { technicalEvidence: technical, requiredSkills: requiredScore, preferredSkills: preferredScore, experienceRelevance, projectRelevance, experienceRequirement, education: edu, keywordCoverage: kw.score, softSkills: soft, githubEvidence: github, linkedinEvidence: linkedin },
      categoryScores: { technical, experience: experienceRelevance, projects: projectRelevance, education: edu, keywords: kw.score, softSkills: soft },
      evidenceStatus: { github: github > 0, linkedin: linkedin > 0 },
      resumeYears, requiredYears: req.requiredYears,
      counts: { requiredTechnologies: required.length, preferredTechnologies: preferred.length, neutralTechnologies: neutral.length, demonstrated: tech.filter(x => x.level === "demonstrated").length, mentioned: tech.filter(x => x.level === "mentioned").length, missing: missing.length, matchedKeywords: kw.matched.length, totalKeywords: req.keywords.length },
      recommendations: Array.from(new Set(recommendations))
    };
  }

  function esc(v) { return String(v || "").replace(/[&<>\"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[c])); }

  function render(result) {
    const panel = document.getElementById("jobMatchResult");
    if (!panel) return;
    const rows = result.technologies.length ? result.technologies.map(item => {
      const priority = item.priority === "required" ? "Required" : item.priority === "preferred" ? "Preferred" : "Other detected";
      const status = item.level === "demonstrated" ? "Demonstrated" : item.level === "mentioned" ? "Mentioned" : "Missing";
      return `<div class="job-match-row"><span><b>${esc(item.name)}</b><small>${priority}</small></span><strong class="status-${item.level}">${status}</strong></div>`;
    }).join("") : "<p class=\"job-match-muted\">No recognized technical requirements were detected.</p>";
    const missing = result.missingTechnologies.length ? result.missingTechnologies.map(esc).join(", ") : "None detected";
    const recs = result.recommendations.length ? `<ul>${result.recommendations.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "<p class=\"job-match-muted\">No major improvements detected.</p>";
    panel.innerHTML = `<div class="job-match-score">${result.score}<span>/100</span></div><p class="job-match-label">Job Match Score · ${esc(result.title)}</p><div class="job-match-summary"><span>${result.counts.requiredTechnologies} required</span><span>${result.counts.preferredTechnologies} preferred</span><span>${result.counts.demonstrated} demonstrated</span><span>${result.counts.missing} missing</span></div><div class="job-match-grid"><div><strong>${result.breakdown.technicalEvidence}%</strong><span>Technical Fit · 40%</span></div><div><strong>${result.breakdown.experienceRelevance}%</strong><span>Experience · 15%</span></div><div><strong>${result.breakdown.projectRelevance}%</strong><span>Projects · 10%</span></div><div><strong>${result.breakdown.experienceRequirement}%</strong><span>Experience Requirement · 10%</span></div><div><strong>${result.breakdown.education}%</strong><span>Education · 5%</span></div><div><strong>${result.breakdown.keywordCoverage}%</strong><span>Keywords · 10%</span></div><div><strong>${result.breakdown.softSkills}%</strong><span>Soft Skills · 5%</span></div><div><strong>${result.breakdown.githubEvidence}%</strong><span>GitHub Evidence · 3%</span></div></div><h4>Missing Skills</h4><p class="job-match-muted">${missing}</p><h4>Technical Requirements</h4>${rows}<h4>What to improve</h4>${recs}`;
    panel.classList.add("visible");
  }

  function setup() {
    const button = document.getElementById("jobMatchBtn"), input = document.getElementById("jobDescriptionInput"), status = document.getElementById("jobMatchStatus");
    if (!button || !input || button.dataset.v8Bound === "true") return;
    button.dataset.v8Bound = "true";
    button.addEventListener("click", () => {
      const job = input.value.trim(), resume = resumeData();
      if (!job) { if (status) status.textContent = "Paste a job description first."; return; }
      const hasResume = arr(resume.skills).length || arr(resume.projects).length || arr(resume.experience).length || arr(resume.education).length || resume.name;
      if (!hasResume) { if (status) status.textContent = "Analyze a resume first, then run the job match."; return; }
      const result = calculate(job, resume);
      window.latestJobMatchResult = result;
      render(result);
      if (status) status.textContent = `Job match calculated: ${result.score}/100 from resume/JD evidence.`;
    });
  }

  window.calculateJobMatchV8 = calculate;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup); else setup();
})();
