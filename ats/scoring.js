// ============================================
// GO RESUME ANALYZER — SCORING ENGINE V3
// ============================================
// Two scores:
// 1) ATS Resume Score      = quality of the resume document.
// 2) Career Profile Score  = strength + evidence of the candidate.
//
// This file intentionally exposes the public functions on window so that
// the classic <script> tags used by the project can access them reliably.
// ============================================

const ATS_SCORING_V3 = {
    resume: {
        contact: 5,
        structure: 10,
        summary: 10,
        skills: 15,
        experience: 20,
        projects: 20,
        achievements: 10,
        education: 5,
        certifications: 5
    },
    career: {
        experience: 25,
        projects: 25,
        skills: 15,
        github: 15,
        linkedin: 10,
        achievements: 5,
        educationCertifications: 5
    }
};

function scoreText(value) {
    return value == null ? "" : String(value).trim();
}

function scoreItems(value) {
    return Array.isArray(value) ? value : [];
}

function scoreArray(value) {
    return scoreItems(value).map(scoreText).filter(Boolean);
}

function scoreJson(value) {
    try { return JSON.stringify(value || []).toLowerCase(); }
    catch (_) { return ""; }
}

function scoreWords(value) {
    const text = scoreText(value);
    return text ? text.split(/\s+/).filter(Boolean).length : 0;
}

function scoreUrl(value, host) {
    const text = scoreText(value).toLowerCase();
    return !!text && text.includes(host);
}

function scoreMetric(value) {
    const text = scoreText(value);
    return /\b\d+(?:\.\d+)?\s*(%|x|k|m|users?|clients?|customers?|requests?|records?|ms|seconds?|minutes?|hours?|days?|months?|projects?|tasks?)\b/i.test(text)
        || /\b\d+\s*\+/i.test(text);
}

function scoreClamp(value, max) {
    return Math.max(0, Math.min(max, Math.round(Number(value) || 0)));
}

function scoreGrade(score) {
    if (score >= 90) return "A+";
    if (score >= 85) return "A";
    if (score >= 75) return "B";
    if (score >= 65) return "C";
    if (score >= 50) return "D";
    return "F";
}

function scoreStatus(score) {
    if (score >= 90) return "Excellent";
    if (score >= 80) return "Very Good";
    if (score >= 70) return "Good";
    if (score >= 60) return "Needs Improvement";
    return "Needs Major Improvement";
}

function scoreResult(score, max, feedback) {
    return {
        score: scoreClamp(score, max),
        maxScore: max,
        feedback: [...new Set(feedback || [])]
    };
}

function scoreContact(resume) {
    let score = 0;
    const feedback = [];
    if (scoreText(resume.name)) score++; else feedback.push("Add your full name clearly at the top of the resume.");
    if (scoreText(resume.email).includes("@")) score++; else feedback.push("Add a professional email address.");
    if (scoreText(resume.phone)) score++; else feedback.push("Add a reachable phone number.");
    if (scoreUrl(resume.linkedin, "linkedin.com/")) score++; else feedback.push("Add a LinkedIn profile URL.");
    if (scoreUrl(resume.github, "github.com/")) score++; else feedback.push("Add a GitHub profile URL.");
    return scoreResult(score, 5, feedback);
}

function scoreStructure(resume) {
    const feedback = [];
    const present = [
        resume.summary,
        resume.education,
        resume.experience,
        resume.skills,
        resume.projects
    ].filter(value => Array.isArray(value) ? value.length > 0 : scoreText(value)).length;

    let score = Math.min(6, present);
    if (present < 4) feedback.push("Add the core resume sections: summary, skills, experience, projects, and education.");
    if (scoreItems(resume.projects).length) score++;
    if (scoreItems(resume.experience).length) score++;
    if (scoreItems(resume.skills).length) score++;
    if (scoreItems(resume.education).length) score++;
    return scoreResult(score, 10, feedback);
}

function scoreSummary(resume) {
    const summary = scoreText(resume.summary);
    const feedback = [];
    if (!summary) return scoreResult(0, 10, ["Add a concise professional summary targeted to the role you want."]);

    let score = 0;
    const words = scoreWords(summary);
    if (words >= 35 && words <= 100) score += 4;
    else if (words >= 20) score += 2;
    else feedback.push("Expand the summary enough to communicate your role, strengths, and technical focus.");

    if (/\b(develop|engineer|build|design|analy[sz]|create|lead|speciali[sz]|experience)\w*/i.test(summary)) score += 2;
    else feedback.push("Use a clear professional identity and action-oriented language in the summary.");

    if (/\b(python|java|javascript|react|fastapi|sql|ai|ml|machine learning|data|cloud|software|backend|frontend|full stack)\b/i.test(summary)) score += 2;
    else feedback.push("Mention the technical area or role you are targeting.");

    if (scoreMetric(summary)) score += 2;
    else feedback.push("Add one concrete scale or impact signal to the summary when appropriate.");

    return scoreResult(score, 10, feedback);
}

function scoreSkills(resume) {
    const skills = scoreArray(resume.skills);
    const feedback = [];
    if (!skills.length) return scoreResult(0, 15, ["Add relevant technical skills."]);

    let score = skills.length >= 10 ? 3 : skills.length >= 5 ? 2 : 1;
    if (skills.length > 50) feedback.push("Reduce keyword dumping and prioritize skills relevant to your target roles.");

    const evidenceText = `${scoreJson(resume.projects)} ${scoreJson(resume.experience)}`;
    const evidenced = skills.filter(skill => evidenceText.includes(skill.toLowerCase())).length;
    const ratio = evidenced / skills.length;
    if (ratio >= 0.60) score += 6;
    else if (ratio >= 0.40) score += 4;
    else if (ratio >= 0.20) score += 2;
    else feedback.push("Support more listed skills with evidence in projects or experience.");

    const skillText = skills.join(" ").toLowerCase();
    const categories = [
        /python|java|javascript|typescript|c\b|c\+\+|sql/,
        /react|node|fastapi|django|spring|express|angular|next/,
        /tensorflow|pytorch|llm|rag|nlp|machine learning|cnn|transformer/,
        /mongodb|postgresql|mysql|redis|firebase|database/,
        /docker|kubernetes|azure|aws|gcp|vercel|render|cloud/,
        /git|github|linux|ci\/cd|testing/
    ];
    const breadth = categories.filter(pattern => pattern.test(skillText)).length;
    score += breadth >= 4 ? 3 : breadth >= 2 ? 2 : 1;

    return scoreResult(score, 15, feedback);
}

function scoreExperience(resume) {
    const items = scoreItems(resume.experience);
    const feedback = [];
    if (!items.length) return scoreResult(0, 20, ["Add internships, work experience, freelance work, or other relevant practical experience."]);

    let score = Math.min(5, items.length * 2);
    const descriptions = items.map(item => scoreText(item && item.description));
    const detailed = descriptions.filter(description => scoreWords(description) >= 25).length;
    if (detailed === items.length) score += 4;
    else if (detailed) score += 2;
    else feedback.push("Make experience descriptions detailed enough to show what you actually built or delivered.");

    const text = descriptions.join(" ");
    const actions = ["built", "developed", "implemented", "designed", "engineered", "deployed", "automated", "optimized", "integrated", "led", "delivered", "analyzed", "created", "managed", "improved"];
    const actionCount = actions.filter(action => new RegExp(`\\b${action}\\w*\\b`, "i").test(text)).length;
    if (actionCount >= 5) score += 4;
    else if (actionCount >= 2) score += 2;
    else feedback.push("Start experience bullets with strong action verbs.");

    if (scoreMetric(text)) score += 4;
    else feedback.push("Quantify experience with users, performance, scale, time saved, revenue, or other measurable outcomes.");

    if (/\b(python|java|javascript|react|fastapi|sql|api|docker|aws|azure|ai|ml|database|backend|frontend)\b/i.test(text)) score += 3;
    else feedback.push("Mention the technical tools and methods used in your experience.");

    return scoreResult(score, 20, feedback);
}

function projectInfo(project) {
    return {
        title: scoreText(project && (project.title || project.name)),
        description: scoreText(project && project.description),
        technologies: scoreArray(project && project.technologies),
        github: scoreText(project && (project.github || project.githubUrl || project.repo || project.repository)),
        live: scoreText(project && (project.live || project.liveDemo || project.demo || project.demoUrl))
    };
}

function scoreProjects(resume) {
    const projects = scoreItems(resume.projects);
    const feedback = [];
    if (!projects.length) return scoreResult(0, 20, ["Add practical projects that demonstrate the skills you claim."]);

    const data = projects.map(projectInfo);
    let score = Math.min(4, projects.length * 2);

    const withTech = data.filter(project => project.technologies.length).length;
    if (withTech === data.length) score += 4;
    else if (withTech) score += 2;
    else feedback.push("List the technologies used in every project.");

    const detailed = data.filter(project => scoreWords(project.description) >= 25).length;
    if (detailed === data.length) score += 4;
    else if (detailed) score += 2;
    else feedback.push("Explain the problem, solution, architecture, and your contribution in each project.");

    const linked = data.filter(project => scoreUrl(project.github, "github.com/")).length;
    if (linked >= Math.min(3, data.length)) score += 3;
    else if (linked) score++;
    else feedback.push("Link important projects to their GitHub repositories.");

    if (data.some(project => scoreUrl(project.live, "http"))) score++;
    else feedback.push("Add live demos for deployable projects when possible.");

    const impact = data.filter(project => scoreMetric(`${project.title} ${project.description}`) || /\b(improv|reduc|increas|optim|scal|automat|achiev|sav|boost|decreas)\w*/i.test(project.description)).length;
    if (impact === data.length) score += 4;
    else if (impact) score += 2;
    else feedback.push("Add measurable impact or technical outcomes to projects.");

    return scoreResult(score, 20, feedback);
}

function scoreAchievements(resume) {
    const items = scoreItems(resume.achievements);
    const feedback = [];
    if (!items.length) return scoreResult(0, 10, ["Add achievements, competitions, awards, leadership, or measurable accomplishments."]);
    let score = Math.min(4, items.length * 2);
    const text = scoreJson(items);
    if (scoreMetric(text)) score += 3; else feedback.push("Quantify your strongest achievements.");
    if (/\b(winner|rank|award|hackathon|finalist|top|lead|led|certified|selected)\b/i.test(text)) score += 2;
    else feedback.push("Highlight recognition, ranking, leadership, or competitive outcomes.");
    if (items.length >= 3) score++;
    return scoreResult(score, 10, feedback);
}

function scoreEducation(resume) {
    const items = scoreItems(resume.education);
    if (!items.length) return scoreResult(0, 5, ["Add your educational qualifications."]);
    const text = scoreJson(items);
    let score = 3;
    if (/\b(university|college|institute)\b/i.test(text)) score++;
    if (/\b(b\.?tech|b\.?e\.?|bachelor|master|m\.?tech|m\.?e\.?|degree)\b/i.test(text)) score++;
    return scoreResult(score, 5, []);
}

function scoreCertifications(resume) {
    const items = scoreItems(resume.certifications);
    if (!items.length) return scoreResult(0, 5, ["Add relevant certifications when they strengthen your target role."]);
    let score = 3;
    if (items.length >= 2) score++;
    if (items.length >= 3) score++;
    return scoreResult(score, 5, []);
}

function scoreLinkedIn(resume) {
    const feedback = [];
    if (!scoreUrl(resume.linkedin, "linkedin.com/")) {
        return scoreResult(0, 10, ["Add a LinkedIn profile so your professional identity can be verified."]);
    }
    let score = 2;
    if (scoreText(resume.summary).length >= 50) score += 2;
    else feedback.push("Keep your LinkedIn About section aligned with your professional summary.");
    if (scoreItems(resume.experience).length) score += 2;
    else feedback.push("Keep your LinkedIn experience history complete.");
    if (scoreItems(resume.skills).length) score += 2;
    else feedback.push("Add your important technical skills to LinkedIn.");
    if (scoreItems(resume.education).length || scoreItems(resume.certifications).length) score++;
    if (scoreItems(resume.projects).length) score++;
    return scoreResult(score, 10, feedback);
}

function calculateATSResumeScore(resume) {
    const r = resume || {};
    const sections = {
        contact: scoreContact(r).score,
        structure: scoreStructure(r).score,
        summary: scoreSummary(r).score,
        skills: scoreSkills(r).score,
        experience: scoreExperience(r).score,
        projects: scoreProjects(r).score,
        achievements: scoreAchievements(r).score,
        education: scoreEducation(r).score,
        certifications: scoreCertifications(r).score
    };

    const feedback = [
        ...scoreContact(r).feedback,
        ...scoreStructure(r).feedback,
        ...scoreSummary(r).feedback,
        ...scoreSkills(r).feedback,
        ...scoreExperience(r).feedback,
        ...scoreProjects(r).feedback,
        ...scoreAchievements(r).feedback,
        ...scoreEducation(r).feedback,
        ...scoreCertifications(r).feedback
    ];

    const total = Object.values(sections).reduce((sum, value) => sum + value, 0);
    return {
        total: scoreClamp(total, 100),
        maxScore: 100,
        percentage: scoreClamp(total, 100),
        grade: scoreGrade(total),
        status: scoreStatus(total),
        sections,
        sectionMax: ATS_SCORING_V3.resume,
        feedback: [...new Set(feedback)].slice(0, 12)
    };
}

function calculateCareerProfileScore(resume, githubScore) {
    const r = resume || {};
    const experience = scoreExperience(r).score;
    const projects = scoreProjects(r).score;
    const skills = scoreSkills(r).score;
    const linkedin = scoreLinkedIn(r).score;
    const achievements = scoreAchievements(r).score;
    const education = scoreEducation(r).score;
    const certifications = scoreCertifications(r).score;

    const github = githubScore == null
        ? (scoreUrl(r.github, "github.com/") ? 3 : 0)
        : scoreClamp(githubScore, 15);

    const sections = {
        experience: scoreClamp(experience * 25 / 20, 25),
        projects: scoreClamp(projects * 25 / 20, 25),
        skills,
        github,
        linkedin,
        achievements: scoreClamp(achievements * 5 / 10, 5),
        educationCertifications: scoreClamp((education + certifications) * 5 / 10, 5)
    };

    const total = Object.values(sections).reduce((sum, value) => sum + value, 0);
    return {
        total: scoreClamp(total, 100),
        maxScore: 100,
        percentage: scoreClamp(total, 100),
        grade: scoreGrade(total),
        status: scoreStatus(total),
        sections,
        sectionMax: ATS_SCORING_V3.career
    };
}

// --------------------------------------------------
// Backward-compatible public API
// --------------------------------------------------
// script.js calls calculateFullATSScore(). The previous scoring rewrite
// accidentally removed that public name. Keep it as the main entry point.
function calculateFullATSScore(resume) {
    const ats = calculateATSResumeScore(resume);
    const career = calculateCareerProfileScore(resume);

    return {
        ...ats,
        resumeScore: ats.total,
        atsResumeScore: ats.total,
        careerProfileScore: career.total,
        careerScore: career.total,
        careerSections: career.sections,
        careerSectionMax: career.sectionMax
    };
}

// Expose everything needed by script.js, bridge.js and report.js.
window.ATS_SCORING_V3 = ATS_SCORING_V3;
window.calculateATSResumeScore = calculateATSResumeScore;
window.calculateCareerProfileScore = calculateCareerProfileScore;
window.calculateFullATSScore = calculateFullATSScore;

console.log("GO RESUME Scoring Engine V3 loaded successfully.");
