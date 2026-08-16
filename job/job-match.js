// ============================================================
// GO RESUME - JOB MATCH ENGINE V1
// Evidence-based resume vs job-description matching.
// ============================================================

(function () {
    "use strict";

    const capturedResume = {
        name: "",
        summary: "",
        skills: [],
        experience: [],
        projects: [],
        education: [],
        certifications: [],
        achievements: [],
        languages: []
    };

    const originalExtractors = {};
    const extractorNames = [
        "extractName",
        "extractSummary",
        "extractSkills",
        "extractExperience",
        "extractProjects",
        "extractEducation",
        "extractCertifications",
        "extractAchievements",
        "extractLanguages"
    ];

    // Capture the parser output without changing the existing parser.
    extractorNames.forEach(function (name) {
        if (typeof window[name] !== "function") return;
        originalExtractors[name] = window[name];
        window[name] = function () {
            const value = originalExtractors[name].apply(this, arguments);
            const key = name.replace(/^extract/, "").replace(/^./, c => c.toLowerCase());
            capturedResume[key] = value;
            return value;
        };
    });

    function normalize(value) {
        return String(value || "")
            .toLowerCase()
            .replace(/[+#.]/g, " ")
            .replace(/[^a-z0-9]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    function words(value) {
        return normalize(value)
            .split(" ")
            .filter(w => w.length >= 2);
    }

    const STOP_WORDS = new Set([
        "the", "and", "for", "with", "from", "that", "this", "you", "your",
        "are", "our", "will", "have", "has", "their", "they", "them", "into",
        "using", "used", "work", "working", "role", "team", "job", "candidate",
        "experience", "years", "year", "strong", "good", "excellent", "looking",
        "ability", "skills", "knowledge", "including", "such", "must", "should"
    ]);

    const COMMON_TECH = [
        "python", "java", "javascript", "typescript", "c++", "c#", "go", "rust",
        "php", "sql", "html", "css", "react", "next.js", "node.js", "express",
        "fastapi", "django", "flask", "spring", "angular", "vue", "tailwind",
        "docker", "kubernetes", "aws", "azure", "gcp", "mongodb", "postgresql",
        "mysql", "redis", "git", "github", "tensorflow", "pytorch", "scikit learn",
        "pandas", "numpy", "opencv", "nlp", "llm", "llms", "rag", "faiss",
        "machine learning", "deep learning", "generative ai", "artificial intelligence",
        "rest api", "rest apis", "graphql", "linux", "firebase", "vercel", "render"
    ];

    function unique(values) {
        return [...new Set(values.map(normalize).filter(Boolean))];
    }

    function resumeCorpus(resume) {
        const parts = [
            resume.summary,
            ...(resume.skills || []),
            ...(resume.languages || []),
            ...(resume.experience || []).flatMap(x => [x.company, x.role, x.description, x.duration]),
            ...(resume.projects || []).flatMap(x => [x.title, x.name, x.description, ...(x.technologies || []), x.github]),
            ...(resume.certifications || []),
            ...(resume.achievements || [])
        ];
        return normalize(parts.join(" "));
    }

    function extractJobRequirements(text) {
        const normalized = normalize(text);
        const detectedTech = COMMON_TECH.filter(tech => normalized.includes(normalize(tech)));

        // Keep meaningful job-description keywords too, while removing generic words.
        const keywordCounts = {};
        words(text).forEach(word => {
            if (STOP_WORDS.has(word) || word.length < 4) return;
            keywordCounts[word] = (keywordCounts[word] || 0) + 1;
        });

        const keywords = Object.entries(keywordCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 25)
            .map(x => x[0]);

        return {
            technologies: unique(detectedTech),
            keywords: unique(keywords),
            corpus: normalized
        };
    }

    function evidenceForTechnology(tech, resume) {
        const target = normalize(tech);
        const resumeSkills = unique(resume.skills || []);
        const skillMatch = resumeSkills.some(s => s === target || s.includes(target) || target.includes(s));

        const experienceText = normalize((resume.experience || []).map(x => [x.role, x.description, x.company].join(" ")).join(" "));
        const projectText = normalize((resume.projects || []).map(x => [x.title, x.description, ...(x.technologies || [])].join(" ")).join(" "));
        const githubText = normalize((resume.projects || []).map(x => x.github).join(" "));

        const experienceMatch = experienceText.includes(target);
        const projectMatch = projectText.includes(target);
        const githubMatch = githubText.includes("github");

        let level = "missing";
        if (experienceMatch || projectMatch) level = "demonstrated";
        else if (skillMatch) level = "mentioned";

        return { skillMatch, experienceMatch, projectMatch, githubMatch, level };
    }

    function calculateJobMatch(jobText, resume) {
        const requirements = extractJobRequirements(jobText);
        const corpus = resumeCorpus(resume);

        const technologyResults = requirements.technologies.map(tech => ({
            technology: tech,
            ...evidenceForTechnology(tech, resume)
        }));

        const demonstrated = technologyResults.filter(x => x.level === "demonstrated").length;
        const mentioned = technologyResults.filter(x => x.level === "mentioned").length;
        const missing = technologyResults.filter(x => x.level === "missing").length;

        const techScore = requirements.technologies.length
            ? Math.round(((demonstrated * 1 + mentioned * 0.6) / requirements.technologies.length) * 100)
            : 50;

        const keywordMatches = requirements.keywords.filter(k => corpus.includes(k));
        const keywordScore = requirements.keywords.length
            ? Math.round((keywordMatches.length / requirements.keywords.length) * 100)
            : 50;

        const projectCount = (resume.projects || []).length;
        const experienceCount = (resume.experience || []).length;
        const projectScore = projectCount >= 2 ? 100 : projectCount === 1 ? 70 : 0;
        const experienceScore = experienceCount >= 2 ? 100 : experienceCount === 1 ? 75 : 0;

        // Weighted job-specific score. Technical evidence gets priority over raw keywords.
        const overall = Math.round(
            techScore * 0.45 +
            keywordScore * 0.20 +
            projectScore * 0.20 +
            experienceScore * 0.15
        );

        const recommendations = [];
        technologyResults.filter(x => x.level === "missing").slice(0, 8).forEach(x => {
            recommendations.push(`Add evidence for ${x.technology} if you genuinely have this skill.`);
        });
        if (keywordScore < 60) recommendations.push("Mirror important job terminology naturally where it accurately describes your experience.");
        if (projectCount === 0) recommendations.push("Add relevant projects that demonstrate the requirements of this role.");
        if (experienceCount === 0) recommendations.push("Highlight relevant internship, freelance, or professional experience where applicable.");

        return {
            score: Math.max(0, Math.min(100, overall)),
            maxScore: 100,
            technologies: technologyResults,
            matchedKeywords: keywordMatches,
            missingTechnologies: technologyResults.filter(x => x.level === "missing").map(x => x.technology),
            breakdown: {
                technicalEvidence: techScore,
                keywordCoverage: keywordScore,
                projectRelevance: projectScore,
                experienceRelevance: experienceScore
            },
            counts: {
                requiredTechnologies: requirements.technologies.length,
                demonstrated,
                mentioned,
                missing
            },
            recommendations: [...new Set(recommendations)]
        };
    }

    function renderResult(result) {
        const panel = document.getElementById("jobMatchResult");
        if (!panel) return;

        const techRows = result.technologies.length
            ? result.technologies.map(x => {
                const label = x.level === "demonstrated" ? "Demonstrated" : x.level === "mentioned" ? "Mentioned" : "Missing";
                return `<div class="job-match-row"><span>${x.technology}</span><strong>${label}</strong></div>`;
            }).join("")
            : `<p class="job-match-muted">No common technical requirements were detected automatically.</p>`;

        const recommendations = result.recommendations.length
            ? `<ul>${result.recommendations.map(x => `<li>${x}</li>`).join("")}</ul>`
            : `<p class="job-match-muted">No major recommendations. Your resume currently covers the detected requirements well.</p>`;

        panel.innerHTML = `
            <div class="job-match-score">${result.score}<span>/100</span></div>
            <p class="job-match-label">Job Match Score</p>
            <div class="job-match-grid">
                <div><strong>${result.breakdown.technicalEvidence}%</strong><span>Technical Evidence</span></div>
                <div><strong>${result.breakdown.keywordCoverage}%</strong><span>Keyword Coverage</span></div>
                <div><strong>${result.breakdown.projectRelevance}%</strong><span>Project Relevance</span></div>
                <div><strong>${result.breakdown.experienceRelevance}%</strong><span>Experience Relevance</span></div>
            </div>
            <h4>Technical Requirements</h4>
            ${techRows}
            <h4>What to improve</h4>
            ${recommendations}
        `;
        panel.classList.add("visible");
    }

    function setup() {
        const button = document.getElementById("jobMatchBtn");
        const input = document.getElementById("jobDescriptionInput");
        const status = document.getElementById("jobMatchStatus");
        if (!button || !input) return;

        button.addEventListener("click", function () {
            const jobText = input.value.trim();
            if (!jobText) {
                if (status) status.textContent = "Paste a job description first.";
                return;
            }

            const result = calculateJobMatch(jobText, capturedResume);
            window.latestJobMatchResult = result;
            renderResult(result);
            if (status) status.textContent = "Job match calculated from your parsed resume.";
            console.log("========== JOB MATCH ==========");
            console.log("Job Match Score:", result.score, "/ 100");
            console.log("Breakdown:", result.breakdown);
            console.log("Technical Requirements:", result.technologies);
            console.log("Recommendations:", result.recommendations);
            console.log("================================");
        });
    }

    window.calculateJobMatch = calculateJobMatch;
    window.getCapturedResumeForJobMatch = () => capturedResume;

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
    else setup();
})();
