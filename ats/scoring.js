// ============================================
// GO RESUME ANALYZER — SCORING ENGINE V2
// ============================================
// Two separate scores:
// 1) ATS Resume Score: quality of the resume document.
// 2) Career Profile Score: strength + evidence of the candidate profile.
//
// Presence alone never earns full credit. Evidence quality matters.
// GitHub/LinkedIn are external verification layers, not resume-quality signals.
// The existing GitHub bridge can replace the GitHub component after live analysis.
// ============================================

const ATS_SCORING_V2 = {
    resume: { contact: 5, structure: 10, summary: 10, skills: 15, experience: 20, projects: 20, achievements: 10, education: 5, certifications: 5 },
    career: { experience: 25, projects: 25, skills: 15, github: 15, linkedin: 10, achievements: 5, educationCertifications: 5 }
};

function v2Text(value) { return value === null || value === undefined ? "" : String(value).trim(); }
function v2Items(value) { return Array.isArray(value) ? value : []; }
function v2TextArray(value) { return v2Items(value).map(v2Text).filter(Boolean); }
function v2Combined(value) { return JSON.stringify(value || []).toLowerCase(); }
function v2HasUrl(value, host = "") { const t = v2Text(value).toLowerCase(); return !!t && (host ? t.includes(host) : /^https?:\/\//.test(t)); }
function v2Words(text) { return v2Text(text).split(/\s+/).filter(Boolean).length; }
function v2Metric(text) { return /\b\d+(?:\.\d+)?\s*(%|x|k|m|users?|clients?|customers?|requests?|records?|ms|seconds?|minutes?|hours?|days?|months?|projects?|tasks?)\b/i.test(text) || /\b\d+\s*\+/i.test(text); }
function v2Matches(text, words) { const t = v2Text(text).toLowerCase(); return words.filter(w => t.includes(w)).length; }
function v2Clamp(value, max) { return Math.max(0, Math.min(max, Math.round(value))); }
function v2Grade(score) { return score >= 90 ? "A+" : score >= 85 ? "A" : score >= 75 ? "B" : score >= 65 ? "C" : score >= 50 ? "D" : "F"; }
function v2Status(score) { return score >= 90 ? "Excellent" : score >= 80 ? "Very Good" : score >= 70 ? "Good" : score >= 60 ? "Needs Improvement" : "Needs Major Improvement"; }
function v2Result(score, maxScore, feedback = []) { return { score: v2Clamp(score, maxScore), maxScore, feedback: [...new Set(feedback)] }; }

function v2ScoreContact(resume) {
    let score = 0; const f = [];
    if (v2Text(resume.name)) score++; else f.push("Add your full name clearly at the top of the resume.");
    if (v2Text(resume.email).includes("@")) score++; else f.push("Add a professional email address.");
    if (v2Text(resume.phone)) score++; else f.push("Add a reachable phone number.");
    if (v2HasUrl(resume.linkedin, "linkedin.com/")) score++; else f.push("Add a LinkedIn profile URL.");
    if (v2HasUrl(resume.github, "github.com/")) score++; else f.push("Add a GitHub profile URL.");
    return v2Result(score, 5, f);
}

function v2ScoreStructure(resume) {
    let score = 0; const f = [];
    const present = [
        ["summary", resume.summary], ["education", resume.education], ["experience", resume.experience],
        ["skills", resume.skills], ["projects", resume.projects]
    ].filter(([, v]) => Array.isArray(v) ? v.length : v2Text(v).length).length;
    score += Math.min(6, present);
    if (present < 4) f.push("Add the core resume sections: summary, skills, experience, projects, and education.");
    if (v2Items(resume.projects).length) score++;
    if (v2Items(resume.experience).length) score++;
    if (v2Items(resume.skills).length) score++;
    if (v2Items(resume.education).length) score++;
    return v2Result(score, 10, f);
}

function v2ScoreSummary(resume) {
    let score = 0; const f = []; const s = v2Text(resume.summary); const words = v2Words(s);
    if (!s) return v2Result(0, 10, ["Add a concise professional summary targeted to the role you want."]);
    if (words >= 35 && words <= 100) score += 4; else if (words >= 20) score += 2; else f.push("Expand the summary enough to communicate your role, strengths, and technical focus.");
    if (/\b(develop|engineer|build|design|analy[sz]|create|lead|speciali[sz]|experience)\w*/i.test(s)) score += 2; else f.push("Use a clear professional identity and action-oriented language in the summary.");
    if (/\b(python|java|javascript|react|fastapi|sql|ai|ml|machine learning|data|cloud|software|backend|frontend|full stack)\b/i.test(s)) score += 2; else f.push("Mention the technical area or role you are targeting.");
    if (v2Metric(s)) score += 2; else f.push("Add one concrete scale or impact signal to the summary when appropriate.");
    return v2Result(score, 10, f);
}

function v2ScoreSkills(resume) {
    let score = 0; const f = []; const skills = v2TextArray(resume.skills);
    const projectText = v2Combined(resume.projects), experienceText = v2Combined(resume.experience);
    if (!skills.length) return v2Result(0, 15, ["Add relevant technical skills."]);
    if (skills.length >= 10) score += 3; else if (skills.length >= 5) score += 2; else score++;
    if (skills.length > 50) f.push("Reduce keyword dumping and prioritize skills relevant to your target roles.");
    const evidenced = skills.filter(skill => { const s = skill.toLowerCase(); return s.length >= 2 && (projectText.includes(s) || experienceText.includes(s)); }).length;
    const ratio = evidenced / skills.length;
    if (ratio >= .60) score += 6; else if (ratio >= .40) score += 4; else if (ratio >= .20) score += 2; else f.push("Support more listed skills with evidence in projects or experience.");
    const skillText = skills.join(" ").toLowerCase();
    const categories = [
        /python|java|javascript|typescript|c\b|c\+\+|sql/, /react|node|fastapi|django|spring|express|angular|next/,
        /tensorflow|pytorch|llm|rag|nlp|machine learning|cnn|transformer/, /mongodb|postgresql|mysql|redis|firebase|database/,
        /docker|kubernetes|azure|aws|gcp|vercel|render|cloud/, /git|github|linux|ci\/cd|testing/
    ];
    const breadth = categories.filter(p => p.test(skillText)).length;
    score += breadth >= 4 ? 3 : breadth >= 2 ? 2 : 1;
    if (ratio < .4) f.push("Show where your most important skills were actually used.");
    return v2Result(score, 15, f);
}

function v2ScoreExperience(resume) {
    let score = 0; const f = []; const items = v2Items(resume.experience);
    if (!items.length) return v2Result(0, 20, ["Add internships, work experience, freelance work, or other relevant practical experience."]);
    score += Math.min(5, items.length * 2);
    const descriptions = items.map(x => v2Text(x && x.description));
    const detailed = descriptions.filter(x => v2Words(x) >= 25).length;
    if (detailed === items.length) score += 4; else if (detailed) score += 2; else f.push("Make experience descriptions detailed enough to show what you actually built or delivered.");
    const all = descriptions.join(" ");
    const actions = ["built","developed","implemented","designed","engineered","deployed","automated","optimized","integrated","led","delivered","analyzed","created","managed","improved"];
    const actionCount = v2Matches(all, actions);
    if (actionCount >= 5) score += 4; else if (actionCount >= 2) score += 2; else f.push("Start experience bullets with strong action verbs.");
    if (v2Metric(all)) score += 4; else f.push("Quantify experience with users, performance, scale, time saved, revenue, or other measurable outcomes.");
    if (/\b(python|java|javascript|react|fastapi|sql|api|docker|aws|azure|ai|ml|database|backend|frontend)\b/i.test(all)) score += 3; else f.push("Mention the technical tools and methods used in your experience.");
    return v2Result(score, 20, f);
}

function v2ProjectEvidence(project) {
    return {
        title: v2Text(project && (project.title || project.name)), description: v2Text(project && project.description),
        tech: v2TextArray(project && project.technologies), github: v2Text(project && project.github),
        live: v2Text(project && (project.live || project.liveDemo || project.demo))
    };
}

function v2ScoreProjects(resume) {
    let score = 0; const f = []; const projects = v2Items(resume.projects);
    if (!projects.length) return v2Result(0, 20, ["Add practical projects that demonstrate the skills you claim."]);
    score += Math.min(4, projects.length * 2);
    const p = projects.map(v2ProjectEvidence);
    const tech = p.filter(x => x.tech.length).length;
    if (tech === projects.length) score += 4; else if (tech) score += 2; else f.push("List the technologies used in every project.");
    const detailed = p.filter(x => v2Words(x.description) >= 25).length;
    if (detailed === projects.length) score += 4; else if (detailed) score += 2; else f.push("Explain the problem, solution, architecture, and your contribution in each project.");
    const gh = p.filter(x => v2HasUrl(x.github, "github.com/")).length;
    if (gh >= Math.min(3, projects.length)) score += 3; else if (gh) score++; else f.push("Link important projects to their GitHub repositories.");
    if (p.some(x => v2HasUrl(x.live))) score++; else f.push("Add live demos for deployable projects when possible.");
    const impact = p.filter(x => v2Metric(`${x.title} ${x.description} ${x.tech.join(" ")}`) || /\b(improv|reduc|increas|optim|scal|automat|achiev|sav|boost|decreas)/i.test(x.description)).length;
    if (impact === projects.length) score += 4; else if (impact) score += 2; else f.push("Add measurable impact or technical outcomes to projects.");
    return v2Result(score, 20, f);
}

function v2ScoreAchievements(resume) {
    let score = 0; const f = []; const items = v2Items(resume.achievements);
    if (!items.length) return v2Result(0, 10, ["Add achievements, competitions, awards, leadership, or measurable accomplishments."]);
    score += Math.min(4, items.length * 2);
    const text = v2Combined(items);
    if (v2Metric(text)) score += 3; else f.push("Quantify your strongest achievements.");
    if (/\b(winner|rank|award|hackathon|finalist|top|lead|led|certified|selected)\b/i.test(text)) score += 2; else f.push("Highlight recognition, ranking, leadership, or competitive outcomes.");
    if (items.length >= 3) score++;
    return v2Result(score, 10, f);
}

function v2ScoreEducation(resume) {
    const items = v2Items(resume.education); const f = [];
    if (!items.length) return v2Result(0, 5, ["Add your educational qualifications."]);
    let score = 3; const text = v2Combined(items);
    if (/\b(university|college|institute)\b/.test(text)) score++;
    if (/\b(b\.?tech|b\.?e\.?|bachelor|master|m\.?tech|m\.?e\.?|degree)\b/.test(text)) score++;
    return v2Result(score, 5, f);
}

function v2ScoreCertifications(resume) {
    const items = v2Items(resume.certifications);
    if (!items.length) return v2Result(0, 5, ["Add relevant certifications when they strengthen your target role."]);
    let score = 3; if (items.length >= 2) score++; if (items.length >= 3) score++;
    return v2Result(score, 5, []);
}

function v2ScoreLinkedIn(resume) {
    let score = 0; const f = [];
    if (!v2HasUrl(resume.linkedin, "linkedin.com/")) return v2Result(0, 10, ["Add a LinkedIn profile so your professional identity can be verified."]);
    score += 2;
    if (v2Text(resume.summary).length >= 50) score += 2; else f.push("Keep your LinkedIn About section aligned with your professional summary.");
    if (v2Items(resume.experience).length) score += 2; else f.push("Keep your LinkedIn experience history complete.");
    if (v2Items(resume.skills).length) score += 2; else f.push("Add your important technical skills to LinkedIn.");
    if (v2Items(resume.education).length || v2Items(resume.certifications).length) score++;
    if (v2Items(resume.projects).length) score++;
    return v2Result(score, 10, f);
}

function calculateATSResumeScore(resume) {
    const r = resume || {};
    const contact = v2ScoreContact(r), structure = v2ScoreStructure(r), summary = v2ScoreSummary(r), skills = v2ScoreSkills(r), experience = v2ScoreExperience(r), projects = v2ScoreProjects(r), achievements = v2ScoreAchievements(r), education = v2ScoreEducation(r), certifications = v2ScoreCertifications(r);
    const sections = { contact: contact.score, structure: structure.score, summary: summary.score, skills: skills.score, experience: experience.score, projects: projects.score, achievements: achievements.score, education: education.score, certifications: certifications.score };
    const feedback = [...contact.feedback, ...structure.feedback, ...summary.feedback, ...skills.feedback, ...experience.feedback, ...projects.feedback, ...achievements.feedback, ...education.feedback, ...certifications.feedback];
    const total = Object.values(sections).reduce((a,b) => a+b, 0);
    return { total: v2Clamp(total,100), maxScore:100, percentage:v2Clamp(total,100), grade:v2Grade(total), status:v2Status(total), sections, sectionMax:ATS_SCORING_V2.resume, feedback:[...new Set(feedback)].slice(0,12) };
}

function calculateCareerProfileScore(resume, githubScore = null) {
    const r = resume || {};
    const experience = v2ScoreExperience(r), projects = v2ScoreProjects(r), skills = v2ScoreSkills(r), linkedin = v2ScoreLinkedIn(r), achievements = v2ScoreAchievements(r), education = v2ScoreEducation(r), certifications = v2ScoreCertifications(r);
    const github = githubScore === null
        ? v2Result(v2HasUrl(r.github,"github.com/") ? 3 : 0,15, v2HasUrl(r.github,"github.com/") ? ["Live GitHub verification has not completed yet."] : ["Add a GitHub profile so your technical work can be verified."])
        : v2Result(githubScore,15);
    const sections = {
        experience: v2Clamp(experience.score * 25 / 20,25), projects: v2Clamp(projects.score * 25 / 20,25), skills: skills.score,
        github: github.score, linkedin: linkedin.score, achievements: v2Clamp(achievements.score * 5 / 10,5),
        educationCertifications: Math.min(5, education.score + certifications.score)
    };
    const total = Object.values(sections).reduce((a,b) => a+b, 0);
    const feedback = [...experience.feedback, ...projects.feedback, ...skills.feedback, ...github.feedback, ...linkedin.feedback, ...achievements.feedback, ...education.feedback, ...certifications.feedback];
    return { total:v2Clamp(total,100), maxScore:100, percentage:v2Clamp(total,100), grade:v2Grade(total), status:v2Status(total), sections, sectionMax:ATS_SCORING_V2.career, feedback:[...new Set(feedback)].slice(0,12) };
}

function calculateFullATSScore(resume) {
    const r = resume || {};
    const resumeScore = calculateATSResumeScore(r);
    const careerScore = calculateCareerProfileScore(r);
    return {
        ...careerScore,
        total: careerScore.total,
        resumeScore: resumeScore.total,
        resumeScoreResult: resumeScore,
        careerProfileScore: careerScore.total,
        careerProfileResult: careerScore
    };
}

window.calculateFullATSScore = calculateFullATSScore;
window.calculateATSResumeScore = calculateATSResumeScore;
window.calculateCareerProfileScore = calculateCareerProfileScore;
'''}