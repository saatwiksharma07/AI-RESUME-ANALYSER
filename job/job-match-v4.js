// GO RESUME - JOB MATCH ENGINE V4
// Evidence-based matching using parsed resume + verified GitHub/LinkedIn analysis.
(function () {
    "use strict";

    const capturedResume = {
        name: "", summary: "", skills: [], experience: [], projects: [],
        education: [], certifications: [], achievements: [], languages: [],
        github: "", linkedin: ""
    };
    let resumeCaptured = false;

    ["extractName", "extractSummary", "extractSkills", "extractExperience", "extractProjects", "extractEducation", "extractCertifications", "extractAchievements", "extractLanguages", "extractGitHub", "extractLinkedIn"].forEach(name => {
        if (typeof window[name] !== "function") return;
        const original = window[name];
        window[name] = function () {
            const value = original.apply(this, arguments);
            capturedResume[name.replace(/^extract/, "").replace(/^./, c => c.toLowerCase())] = value;
            resumeCaptured = true;
            return value;
        };
    });

    const tech = ["python","java","javascript","typescript","c++","c#","go","rust","php","sql","html","css","react","next.js","node.js","express","fastapi","django","flask","spring","angular","vue","tailwind","docker","kubernetes","aws","azure","gcp","mongodb","postgresql","mysql","redis","git","github","tensorflow","pytorch","scikit learn","scikit-learn","pandas","numpy","opencv","nlp","llm","llms","rag","faiss","machine learning","deep learning","generative ai","artificial intelligence","rest api","rest apis","graphql","linux","firebase","vercel","render"];
    const stop = new Set(["the","and","for","with","from","that","this","you","your","are","our","will","have","has","their","they","them","into","using","used","work","working","role","team","job","candidate","experience","years","year","strong","good","excellent","looking","ability","skills","knowledge","including","such","must","should","responsible","responsibilities","required","preferred","about","join","company","position","development"]);
    const norm = value => String(value || "").toLowerCase().replace(/[+#.]/g, " ").replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const uniq = values => [...new Set(values.map(norm).filter(Boolean))];
    const values = value => Array.isArray(value) ? value : [value].filter(Boolean);
    const validProfileUrl = value => {
        const text = norm(value);
        return Boolean(text) && !text.includes("not found");
    };

    function getResumeForMatch() {
        const live = window.resumeData && typeof window.resumeData === "object" ? window.resumeData : {};
        return {
            ...capturedResume,
            ...live,
            skills: values(live.skills && live.skills.length ? live.skills : capturedResume.skills),
            experience: values(live.experience && live.experience.length ? live.experience : capturedResume.experience),
            projects: values(live.projects && live.projects.length ? live.projects : capturedResume.projects),
            education: values(live.education && live.education.length ? live.education : capturedResume.education),
            certifications: values(live.certifications && live.certifications.length ? live.certifications : capturedResume.certifications),
            achievements: values(live.achievements && live.achievements.length ? live.achievements : capturedResume.achievements),
            languages: values(live.languages && live.languages.length ? live.languages : capturedResume.languages)
        };
    }

    function corpus(x) {
        return norm([
            x.summary,
            ...values(x.skills),
            ...values(x.languages),
            ...values(x.experience).flatMap(e => typeof e === "string" ? [e] : [e.company, e.role, e.description, e.duration]),
            ...values(x.projects).flatMap(p => typeof p === "string" ? [p] : [p.title, p.name, p.description, ...values(p.technologies), p.github]),
            ...values(x.certifications),
            ...values(x.achievements)
        ].join(" "));
    }

    function requirements(text) {
        const normalized = norm(text);
        const technologies = uniq(tech.filter(item => normalized.includes(norm(item))));
        const counts = {};
        normalized.split(" ").forEach(word => {
            if (!stop.has(word) && word.length >= 4) counts[word] = (counts[word] || 0) + 1;
        });
        return {
            technologies,
            keywords: Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 30).map(item => item[0])
        };
    }

    function evidence(technology, x) {
        const query = norm(technology);
        const skills = uniq(values(x.skills));
        const experience = norm(values(x.experience).map(item => typeof item === "string" ? item : [item.role, item.description, item.company].join(" ")).join(" "));
        const projects = norm(values(x.projects).map(item => typeof item === "string" ? item : [item.title, item.name, item.description, ...values(item.technologies)].join(" ")).join(" "));
        const skillMatch = skills.some(skill => skill === query || skill.includes(query) || query.includes(skill));
        const experienceMatch = experience.includes(query);
        const projectMatch = projects.includes(query);
        return {
            technology,
            skillMatch,
            experienceMatch,
            projectMatch,
            level: experienceMatch || projectMatch ? "demonstrated" : skillMatch ? "mentioned" : "missing"
        };
    }

    function relevance(req, x, type) {
        const items = values(x[type]);
        if (!items.length) return 0;
        if (!req.technologies.length) return 50;
        const scores = items.map(item => {
            const text = norm(type === "projects"
                ? (typeof item === "string" ? item : [item.title, item.name, item.description, ...values(item.technologies)].join(" "))
                : (typeof item === "string" ? item : [item.role, item.description, item.company].join(" ")));
            return req.technologies.filter(technology => text.includes(norm(technology))).length / req.technologies.length;
        });
        return Math.round(Math.max(...scores) * 100);
    }

    function profileEvidence(x) {
        const githubAnalysis = window.latestATSResult?.githubAnalysis;
        const githubVerified = Boolean(githubAnalysis?.available && githubAnalysis?.verified !== false);
        const github = githubVerified
            ? Math.round(Math.max(0, Math.min(100, (Number(githubAnalysis.score) || 0) / Math.max(1, Number(githubAnalysis.maxScore) || 15) * 100)))
            : 0;

        const linkedInEvidence = window.linkedinEvidence;
        const linkedinVerified = Boolean(linkedInEvidence?.available && linkedInEvidence?.verified !== false);
        const linkedin = linkedinVerified
            ? Math.round(Math.max(0, Math.min(100, (Number(linkedInEvidence.score) || 0) / Math.max(1, Number(linkedInEvidence.maxScore) || 10) * 100)))
            : 0;

        return {
            github,
            linkedin,
            githubVerified,
            linkedinVerified,
            githubSource: githubVerified ? "verified-analysis" : validProfileUrl(x.github) ? "resume-url-not-verified" : "none",
            linkedinSource: linkedinVerified ? "verified-analysis" : validProfileUrl(x.linkedin) ? "resume-url-not-verified" : "none"
        };
    }

    function calculateJobMatch(jobText, x) {
        const req = requirements(jobText);
        const results = req.technologies.map(technology => evidence(technology, x));
        const demonstrated = results.filter(item => item.level === "demonstrated").length;
        const mentioned = results.filter(item => item.level === "mentioned").length;
        const technicalEvidence = req.technologies.length
            ? Math.round(((demonstrated + mentioned * 0.6) / req.technologies.length) * 100)
            : 50;
        const corpusText = corpus(x);
        const matchedKeywords = req.keywords.filter(keyword => corpusText.includes(keyword));
        const keywordCoverage = req.keywords.length ? Math.round(matchedKeywords.length / req.keywords.length * 100) : 50;
        const projectRelevance = relevance(req, x, "projects");
        const experienceRelevance = relevance(req, x, "experience");
        const profile = profileEvidence(x);
        const score = Math.round(
            technicalEvidence * 0.30 +
            experienceRelevance * 0.25 +
            projectRelevance * 0.20 +
            profile.github * 0.10 +
            profile.linkedin * 0.05 +
            keywordCoverage * 0.10
        );

        const recommendations = [];
        results.filter(item => item.level === "missing").slice(0, 8).forEach(item => recommendations.push(`Add evidence for ${item.technology} only if you genuinely have this skill.`));
        if (projectRelevance < 60) recommendations.push("Strengthen project descriptions with the technologies and outcomes most relevant to this role.");
        if (experienceRelevance < 60) recommendations.push("Highlight relevant experience, responsibilities and technologies you actually used.");
        if (!profile.githubVerified) recommendations.push(profile.githubSource === "resume-url-not-verified" ? "Your resume includes a GitHub URL, but it was not verified in the completed GitHub analysis." : "Add a GitHub profile if you have relevant public work to show.");
        if (!profile.linkedinVerified) recommendations.push(profile.linkedinSource === "resume-url-not-verified" ? "Your resume includes a LinkedIn URL, but the connected LinkedIn identity was not confidently verified." : "Add a LinkedIn profile for stronger professional-profile evidence.");
        if (keywordCoverage < 60) recommendations.push("Use important job terminology naturally where it accurately describes your background.");

        return {
            score: Math.max(0, Math.min(100, score)),
            maxScore: 100,
            requirements: req,
            technologies: results,
            matchedKeywords,
            missingTechnologies: results.filter(item => item.level === "missing").map(item => item.technology),
            breakdown: {
                technicalEvidence,
                experienceRelevance,
                projectRelevance,
                githubEvidence: profile.github,
                linkedinEvidence: profile.linkedin,
                keywordCoverage
            },
            evidenceStatus: {
                github: { verified: profile.githubVerified, source: profile.githubSource },
                linkedin: { verified: profile.linkedinVerified, source: profile.linkedinSource }
            },
            counts: {
                requiredTechnologies: req.technologies.length,
                demonstrated,
                mentioned,
                missing: results.length - demonstrated - mentioned,
                matchedKeywords: matchedKeywords.length,
                totalKeywords: req.keywords.length
            },
            recommendations: [...new Set(recommendations)]
        };
    }

    function render(result) {
        const panel = document.getElementById("jobMatchResult");
        if (!panel) return;
        const rows = result.technologies.length
            ? result.technologies.map(item => `<div class="job-match-row"><span>${item.technology}</span><strong>${item.level === "demonstrated" ? "Demonstrated" : item.level === "mentioned" ? "Mentioned" : "Missing"}</strong></div>`).join("")
            : "<p class=\"job-match-muted\">No recognized technical requirements were detected. The score uses broader keyword evidence instead.</p>";
        const recommendations = result.recommendations.length
            ? `<ul>${result.recommendations.map(item => `<li>${item}</li>`).join("")}</ul>`
            : "<p class=\"job-match-muted\">No major recommendations.</p>";
        panel.innerHTML = `<div class="job-match-score">${result.score}<span>/100</span></div><p class="job-match-label">Job Match Score</p><div class="job-match-grid"><div><strong>${result.breakdown.technicalEvidence}%</strong><span>Technical Evidence · 30%</span></div><div><strong>${result.breakdown.experienceRelevance}%</strong><span>Experience Relevance · 25%</span></div><div><strong>${result.breakdown.projectRelevance}%</strong><span>Project Relevance · 20%</span></div><div><strong>${result.breakdown.githubEvidence}%</strong><span>GitHub Evidence · 10%</span></div><div><strong>${result.breakdown.linkedinEvidence}%</strong><span>LinkedIn Evidence · 5%</span></div><div><strong>${result.breakdown.keywordCoverage}%</strong><span>Keyword / ATS · 10%</span></div></div><h4>Technical Requirements</h4>${rows}<h4>What to improve</h4>${recommendations}`;
        panel.classList.add("visible");
    }

    function setup() {
        const button = document.getElementById("jobMatchBtn");
        const input = document.getElementById("jobDescriptionInput");
        const status = document.getElementById("jobMatchStatus");
        if (!button || !input) return;
        console.log("GO RESUME Job Match Engine V4 loaded successfully.");
        button.addEventListener("click", () => {
            const text = input.value.trim();
            const resume = getResumeForMatch();
            if (!text) {
                if (status) status.textContent = "Paste a job description first.";
                return;
            }
            const hasResume = resumeCaptured || values(resume.skills).length || values(resume.projects).length || values(resume.experience).length || norm(resume.name);
            if (!hasResume) {
                if (status) status.textContent = "Analyze a resume first, then run the job match.";
                return;
            }
            const result = calculateJobMatch(text, resume);
            window.latestJobMatchResult = result;
            render(result);
            if (status) status.textContent = `Job match calculated from your parsed resume and verified external evidence: ${result.score}/100.`;
            console.group("GO RESUME Job Match V4");
            console.log("Score:", `${result.score}/100`);
            console.log("Requirements:", result.requirements);
            console.log("Breakdown:", result.breakdown);
            console.log("Evidence status:", result.evidenceStatus);
            console.log("Missing technologies:", result.missingTechnologies);
            console.log("Result:", result);
            console.groupEnd();
        });
    }

    window.calculateJobMatch = calculateJobMatch;
    window.getCapturedResumeForJobMatch = getResumeForMatch;
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
    else setup();
})();
