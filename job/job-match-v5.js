// GO RESUME - JOB MATCH ENGINE V5
// Job-specific matching with requirement categories, evidence levels and explainable scoring.
(function () {
    "use strict";

    const TECH = [
        "python","java","javascript","typescript","c++","c#","go","rust","php","sql",
        "html","css","react","next.js","node.js","express","fastapi","django","flask","spring",
        "angular","vue","tailwind","docker","kubernetes","aws","azure","gcp","mongodb","postgresql",
        "mysql","redis","git","github","tensorflow","pytorch","scikit learn","scikit-learn","pandas",
        "numpy","opencv","nlp","llm","llms","rag","faiss","machine learning","deep learning",
        "generative ai","artificial intelligence","rest api","rest apis","graphql","linux","firebase","vercel","render"
    ];

    const CATEGORY_PATTERNS = {
        experience: /\b(\d+\+?\s*(years?|yrs?)|years?\s+of\s+experience|professional experience|work experience|internship|internships|experience with)\b/i,
        education: /\b(bachelor'?s?|master'?s?|b\.?tech|m\.?tech|b\.?e\.?|m\.?e\.?|bca|mca|degree|diploma|computer science|information technology)\b/i,
        responsibilities: /\b(responsibilit(y|ies)|responsible for|you will|role includes|duties|build|develop|design|maintain|implement|deploy|collaborate|lead)\b/i,
        softSkills: /\b(communication|leadership|teamwork|collaboration|problem[- ]solving|analytical|adaptability|time management|presentation|interpersonal)\b/i
    };

    const STOP = new Set([
        "the","and","for","with","from","that","this","you","your","are","our","will","have","has","their","they","them",
        "into","using","used","work","working","role","team","job","candidate","experience","years","year","strong","good",
        "excellent","looking","ability","skills","knowledge","including","such","must","should","responsible","responsibilities",
        "required","preferred","about","join","company","position","development","develop","build","using","based","also","across",
        "within","through","provide","support","ensure","including","least","plus","like","would","could","able","well"
    ]);

    const norm = value => String(value || "").toLowerCase().replace(/[+#.]/g, " ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const uniq = values => [...new Set(values.map(norm).filter(Boolean))];
    const arr = value => Array.isArray(value) ? value : (value ? [value] : []);

    function resumeCorpus(x) {
        return norm([
            x.summary,
            ...arr(x.skills), ...arr(x.languages), ...arr(x.certifications), ...arr(x.achievements),
            ...arr(x.education).flatMap(e => typeof e === "string" ? [e] : [e.degree, e.institution, e.field, e.description]),
            ...arr(x.experience).flatMap(e => typeof e === "string" ? [e] : [e.company, e.role, e.description, e.duration]),
            ...arr(x.projects).flatMap(p => typeof p === "string" ? [p] : [p.title, p.name, p.description, ...arr(p.technologies), p.github])
        ].join(" "));
    }

    function sectionCorpus(x, type) {
        return norm(arr(x[type]).map(item => {
            if (typeof item === "string") return item;
            return [item.title, item.name, item.role, item.company, item.description, item.duration, ...arr(item.technologies)].join(" ");
        }).join(" "));
    }

    function getResume() {
        const live = window.resumeData && typeof window.resumeData === "object" ? window.resumeData : {};
        const captured = window.getCapturedResumeForJobMatch ? window.getCapturedResumeForJobMatch() : {};
        return {
            ...captured, ...live,
            skills: arr(live.skills?.length ? live.skills : captured.skills),
            experience: arr(live.experience?.length ? live.experience : captured.experience),
            projects: arr(live.projects?.length ? live.projects : captured.projects),
            education: arr(live.education?.length ? live.education : captured.education),
            certifications: arr(live.certifications?.length ? live.certifications : captured.certifications),
            achievements: arr(live.achievements?.length ? live.achievements : captured.achievements),
            languages: arr(live.languages?.length ? live.languages : captured.languages)
        };
    }

    function extractRequirements(text) {
        const source = String(text || "");
        const normalized = norm(source);
        const technologies = uniq(TECH.filter(t => normalized.includes(norm(t))));

        const frequency = {};
        normalized.split(" ").forEach(word => {
            if (!STOP.has(word) && word.length >= 4 && !/^\d+$/.test(word)) frequency[word] = (frequency[word] || 0) + 1;
        });

        const keywords = Object.entries(frequency)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 25)
            .map(([word]) => word);

        const categoryText = {
            experience: CATEGORY_PATTERNS.experience.test(source),
            education: CATEGORY_PATTERNS.education.test(source),
            responsibilities: CATEGORY_PATTERNS.responsibilities.test(source),
            softSkills: CATEGORY_PATTERNS.softSkills.test(source)
        };

        return { technologies, keywords, categories: categoryText };
    }

    function technologyEvidence(technology, x) {
        const q = norm(technology);
        const skills = uniq(arr(x.skills));
        const experience = sectionCorpus(x, "experience");
        const projects = sectionCorpus(x, "projects");
        const all = resumeCorpus(x);
        const skillMatch = skills.some(s => s === q || s.includes(q) || q.includes(s));
        const experienceMatch = experience.includes(q);
        const projectMatch = projects.includes(q);
        const corpusMatch = all.includes(q);
        return {
            technology,
            level: experienceMatch || projectMatch ? "demonstrated" : skillMatch || corpusMatch ? "mentioned" : "missing",
            skillMatch, experienceMatch, projectMatch
        };
    }

    function sectionRelevance(req, x, type) {
        const corpus = sectionCorpus(x, type);
        if (!corpus) return 0;
        if (!req.technologies.length) return 50;
        const matched = req.technologies.filter(t => corpus.includes(norm(t))).length;
        return Math.round(matched / req.technologies.length * 100);
    }

    function categoryScores(req, x) {
        const scores = {};
        if (req.categories.experience) scores.experience = arr(x.experience).length ? 100 : 0;
        if (req.categories.education) scores.education = arr(x.education).length ? 100 : 0;
        if (req.categories.responsibilities) scores.responsibilities = arr(x.experience).length || arr(x.projects).length ? 100 : 0;
        if (req.categories.softSkills) {
            const c = resumeCorpus(x);
            scores.softSkills = ["communication","leadership","teamwork","collaboration","problem solving","analytical","adaptability","time management","presentation","interpersonal"]
                .filter(s => c.includes(s)).length >= 2 ? 100 : c ? 50 : 0;
        }
        return scores;
    }

    function externalEvidence(x) {
        const g = window.latestATSResult?.githubAnalysis;
        const l = window.linkedinEvidence;
        const githubVerified = Boolean(g?.available && g?.verified !== false);
        const linkedinVerified = Boolean(l?.available && l?.verified !== false);
        return {
            github: githubVerified ? Math.round(Math.min(100, Math.max(0, (Number(g.score) || 0) / Math.max(1, Number(g.maxScore) || 15) * 100))) : 0,
            linkedin: linkedinVerified ? Math.round(Math.min(100, Math.max(0, (Number(l.score) || 0) / Math.max(1, Number(l.maxScore) || 10) * 100))) : 0,
            githubVerified,
            linkedinVerified
        };
    }

    function calculateJobMatch(jobText, x) {
        const req = extractRequirements(jobText);
        const technologies = req.technologies.map(t => technologyEvidence(t, x));
        const demonstrated = technologies.filter(t => t.level === "demonstrated").length;
        const mentioned = technologies.filter(t => t.level === "mentioned").length;
        const missing = technologies.length - demonstrated - mentioned;
        const technicalEvidence = technologies.length ? Math.round((demonstrated + mentioned * 0.6) / technologies.length * 100) : 50;
        const corpus = resumeCorpus(x);
        const matchedKeywords = req.keywords.filter(k => corpus.includes(k));
        const keywordCoverage = req.keywords.length ? Math.round(matchedKeywords.length / req.keywords.length * 100) : 50;
        const experienceRelevance = sectionRelevance(req, x, "experience");
        const projectRelevance = sectionRelevance(req, x, "projects");
        const categories = categoryScores(req, x);
        const categoryValues = Object.values(categories);
        const categoryCoverage = categoryValues.length ? Math.round(categoryValues.reduce((a,b) => a+b, 0) / categoryValues.length) : 50;
        const external = externalEvidence(x);

        // Primary job fit is intentionally driven by resume/JD evidence. External profiles are supporting evidence only.
        const score = Math.round(
            technicalEvidence * 0.32 +
            experienceRelevance * 0.22 +
            projectRelevance * 0.18 +
            keywordCoverage * 0.10 +
            categoryCoverage * 0.10 +
            external.github * 0.05 +
            external.linkedin * 0.03
        );

        const recommendations = [];
        technologies.filter(t => t.level === "missing").slice(0, 8).forEach(t => recommendations.push(`If you genuinely have ${t.technology}, add concrete evidence in Skills, Experience or Projects.`));
        if (experienceRelevance < 60 && arr(x.experience).length) recommendations.push("Rewrite the most relevant experience bullets to name the technologies, responsibilities and measurable outcomes that match this role.");
        if (projectRelevance < 60 && arr(x.projects).length) recommendations.push("Emphasize the projects that use the job's technologies and describe what you built and achieved.");
        if (keywordCoverage < 60) recommendations.push("Use important job terminology naturally where it truthfully describes your existing background; do not keyword-stuff.");
        if (req.categories.experience && !arr(x.experience).length) recommendations.push("This job emphasizes experience, but no experience section was detected in the parsed resume.");
        if (req.categories.education && !arr(x.education).length) recommendations.push("This job mentions an education requirement, but no education section was detected.");
        if (!external.githubVerified && x.github) recommendations.push("A GitHub URL is present, but GitHub evidence was not verified in this analysis.");
        if (!external.linkedinVerified && x.linkedin) recommendations.push("A LinkedIn URL is present, but LinkedIn evidence was not verified in this analysis.");

        return {
            score: Math.max(0, Math.min(100, score)), maxScore: 100,
            requirements: req, technologies,
            matchedKeywords,
            missingTechnologies: technologies.filter(t => t.level === "missing").map(t => t.technology),
            breakdown: { technicalEvidence, experienceRelevance, projectRelevance, keywordCoverage, categoryCoverage, githubEvidence: external.github, linkedinEvidence: external.linkedin },
            categoryScores: categories,
            evidenceStatus: { github: external.githubVerified, linkedin: external.linkedinVerified },
            counts: { requiredTechnologies: technologies.length, demonstrated, mentioned, missing, matchedKeywords: matchedKeywords.length, totalKeywords: req.keywords.length },
            recommendations: [...new Set(recommendations)]
        };
    }

    function escapeHTML(value) {
        return String(value || "").replace(/[&<>\"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[c]));
    }

    function render(result) {
        const panel = document.getElementById("jobMatchResult");
        if (!panel) return;
        const rows = result.technologies.length
            ? result.technologies.map(item => `<div class="job-match-row"><span>${escapeHTML(item.technology)}</span><strong class="status-${item.level}">${item.level === "demonstrated" ? "Demonstrated" : item.level === "mentioned" ? "Mentioned" : "Missing"}</strong></div>`).join("")
            : `<p class="job-match-muted">No recognized technical requirements were detected. The score uses broader job keywords and sections instead.</p>`;
        const missing = result.missingTechnologies.length ? result.missingTechnologies.map(escapeHTML).join(", ") : "None detected";
        const recommendations = result.recommendations.length ? `<ul>${result.recommendations.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ul>` : `<p class="job-match-muted">No major improvements detected.</p>`;
        panel.innerHTML = `<div class="job-match-score">${result.score}<span>/100</span></div><p class="job-match-label">Job Match Score</p><div class="job-match-summary"><span>${result.counts.demonstrated} demonstrated</span><span>${result.counts.mentioned} mentioned</span><span>${result.counts.missing} missing</span><span>${result.counts.matchedKeywords}/${result.counts.totalKeywords} keywords</span></div><div class="job-match-grid"><div><strong>${result.breakdown.technicalEvidence}%</strong><span>Technical Evidence · 32%</span></div><div><strong>${result.breakdown.experienceRelevance}%</strong><span>Experience · 22%</span></div><div><strong>${result.breakdown.projectRelevance}%</strong><span>Projects · 18%</span></div><div><strong>${result.breakdown.keywordCoverage}%</strong><span>Keywords · 10%</span></div><div><strong>${result.breakdown.categoryCoverage}%</strong><span>Requirements · 10%</span></div><div><strong>${result.breakdown.githubEvidence}%</strong><span>GitHub · 5%</span></div><div><strong>${result.breakdown.linkedinEvidence}%</strong><span>LinkedIn · 3%</span></div></div><h4>Missing Technical Skills</h4><p class="job-match-muted">${missing}</p><h4>Technical Requirements</h4>${rows}<h4>What to improve</h4>${recommendations}`;
        panel.classList.add("visible");
    }

    function setup() {
        const button = document.getElementById("jobMatchBtn");
        const input = document.getElementById("jobDescriptionInput");
        const status = document.getElementById("jobMatchStatus");
        if (!button || !input || button.dataset.v5Bound === "true") return;
        button.dataset.v5Bound = "true";
        button.addEventListener("click", () => {
            const text = input.value.trim();
            const resume = getResume();
            if (!text) { if (status) status.textContent = "Paste a job description first."; return; }
            const hasResume = arr(resume.skills).length || arr(resume.projects).length || arr(resume.experience).length || arr(resume.education).length || norm(resume.name);
            if (!hasResume) { if (status) status.textContent = "Analyze a resume first, then run the job match."; return; }
            const result = calculateJobMatch(text, resume);
            window.latestJobMatchResult = result;
            render(result);
            if (status) status.textContent = `Job match calculated: ${result.score}/100 from resume/JD evidence.`;
        });
    }

    window.calculateJobMatchV5 = calculateJobMatch;
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
    else setup();
})();
