// ============================================
// CAREER / ATS SCORING ENGINE
// ============================================
//
// Projects & Technical Proof   20
// Experience                   20
// Skills                       15
// GitHub                       15
// LinkedIn                     10
// Resume Content               10
// Education                     5
// Certifications                5
//                              ---
//                              100
//
// GitHub and LinkedIn are currently scored from
// information available in the parsed resume.
// Full live-profile analysis will be added as a
// separate integration layer later.
// ============================================

const ATS_SCORING = {
    projects: 20,
    experience: 20,
    skills: 15,
    github: 15,
    linkedin: 10,
    content: 10,
    education: 5,
    certifications: 5
};

function hasItems(value) {
    return Array.isArray(value) && value.length > 0;
}

function textOf(value) {
    if (value === null || value === undefined) return "";
    return String(value).trim();
}

function combinedText(items) {
    return JSON.stringify(items || []).toLowerCase();
}

function hasUrl(value) {
    const text = textOf(value).toLowerCase();
    return (
        text.startsWith("http://") ||
        text.startsWith("https://") ||
        text.includes("github.com/") ||
        text.includes("linkedin.com/")
    );
}

function countProjectGithubLinks(projects) {
    return (projects || []).filter(project =>
        hasUrl(project && project.github) &&
        textOf(project.github).toLowerCase().includes("github.com/")
    ).length;
}

function countProjectLiveLinks(projects) {
    return (projects || []).filter(project =>
        hasUrl(project && project.live)
    ).length;
}

// ============================================
// PROJECTS & TECHNICAL PROOF - 20
// ============================================

function scoreProjects(resume) {

    let score = 0;
    const feedback = [];
    const projects = resume.projects || [];

    if (!projects.length) {
        feedback.push("Add projects that demonstrate your practical technical skills.");
        return { score: 0, maxScore: ATS_SCORING.projects, feedback };
    }

    // Projects exist: 4
    score += 4;

    // Multiple projects: 3
    if (projects.length >= 2) score += 3;
    else feedback.push("Add another strong project to demonstrate broader practical experience.");

    // Technologies: 4
    const projectsWithTech = projects.filter(project =>
        hasItems(project && project.technologies)
    ).length;

    if (projectsWithTech > 0) score += 2;
    if (projectsWithTech === projects.length) score += 2;
    else feedback.push("List the technologies used in every project.");

    // Descriptions: 3
    const detailedProjects = projects.filter(project =>
        textOf(project && project.description).length >= 50
    ).length;

    if (detailedProjects > 0) score += 2;
    if (detailedProjects === projects.length) score += 1;
    else feedback.push("Strengthen project descriptions with the problem, solution, and technical implementation.");

    // GitHub repositories: 3
    const githubLinks = countProjectGithubLinks(projects);

    if (githubLinks > 0) score += 2;
    if (githubLinks >= 2) score += 1;
    else if (githubLinks === 0) feedback.push("Add GitHub repository links to your projects when available.");

    // Live demos: 1
    if (countProjectLiveLinks(projects) > 0) score += 1;
    else feedback.push("Add a live demo for deployable projects when possible.");

    // Impact: 2
    const projectText = combinedText(projects);
    const hasImpact =
        /\b\d+(?:\.\d+)?\s*(%|x|users?|ms|seconds?|minutes?|hours?|projects?|records?|requests?)\b/i.test(projectText) ||
        /\b(improved|reduced|increased|optimized|scaled|automated|achieved|saved|boosted)\b/i.test(projectText);

    if (hasImpact) score += 2;
    else feedback.push("Add measurable impact to projects, such as performance improvements, users, scale, or time saved.");

    return {
        score: Math.min(score, ATS_SCORING.projects),
        maxScore: ATS_SCORING.projects,
        feedback
    };
}

// ============================================
// EXPERIENCE - 20
// ============================================

function scoreExperience(resume) {

    let score = 0;
    const feedback = [];
    const experience = resume.experience || [];

    if (!experience.length) {
        feedback.push("Add internships, work experience, freelance work, or relevant practical experience.");
        return { score: 0, maxScore: ATS_SCORING.experience, feedback };
    }

    score += 5;

    if (experience.length >= 2) score += 3;
    else feedback.push("Add more relevant experience when available.");

    const detailed = experience.filter(item =>
        textOf(item && item.description).length >= 60
    ).length;

    if (detailed > 0) score += 2;
    if (detailed === experience.length) score += 2;
    else feedback.push("Make every experience entry more specific and results-focused.");

    const experienceText = combinedText(experience);
    const actionWords = [
        "built", "developed", "created", "implemented", "designed",
        "led", "managed", "improved", "optimized", "automated",
        "engineered", "analyzed", "deployed", "integrated", "delivered"
    ];

    const actionCount = actionWords.filter(word =>
        experienceText.includes(word)
    ).length;

    if (actionCount >= 2) score += 3;
    else feedback.push("Use strong action verbs such as built, implemented, optimized, engineered, and delivered.");

    const hasMetrics =
        /\b\d+(?:\.\d+)?\s*(%|x|users?|ms|seconds?|minutes?|hours?|projects?|tasks?|requests?)\b/i.test(experienceText) ||
        /\b\d+\s*\+/.test(experienceText);

    if (hasMetrics) score += 5;
    else feedback.push("Quantify your experience with measurable results wherever possible.");

    return {
        score: Math.min(score, ATS_SCORING.experience),
        maxScore: ATS_SCORING.experience,
        feedback
    };
}

// ============================================
// SKILLS - 15
// ============================================

function scoreSkills(resume) {

    let score = 0;
    const feedback = [];
    const skills = resume.skills || [];
    const experienceText = combinedText(resume.experience);
    const projectText = combinedText(resume.projects);

    if (!skills.length) {
        feedback.push("Add relevant technical and professional skills.");
        return { score: 0, maxScore: ATS_SCORING.skills, feedback };
    }

    // Quantity: 5
    if (skills.length >= 5) score += 3;
    if (skills.length >= 10) score += 2;
    if (skills.length < 5) feedback.push("Add more relevant skills to improve keyword coverage.");

    // Evidence in projects/experience: 5
    const evidencedSkills = skills.filter(skill => {
        const normalized = textOf(skill).toLowerCase();
        return normalized.length > 1 &&
            (experienceText.includes(normalized) || projectText.includes(normalized));
    }).length;

    const evidenceRatio = skills.length ? evidencedSkills / skills.length : 0;

    if (evidenceRatio >= 0.50) score += 5;
    else if (evidenceRatio >= 0.25) score += 3;
    else if (evidenceRatio > 0) score += 1;
    else feedback.push("Show evidence of your listed skills through projects or experience.");

    // Technical breadth: 3
    const skillText = skills.join(" ").toLowerCase();
    const categories = [
        /python|java|javascript|typescript|c\b|sql/,
        /react|node|fastapi|django|spring|express|angular/,
        /tensorflow|pytorch|llm|rag|nlp|machine learning|cnn/,
        /mongodb|postgresql|mysql|redis|firebase/,
        /docker|kubernetes|azure|aws|gcp|vercel|render/,
        /git|github|linux|ci\/cd/
    ];

    const categoryCount = categories.filter(pattern => pattern.test(skillText)).length;

    if (categoryCount >= 4) score += 3;
    else if (categoryCount >= 2) score += 2;
    else score += 1;

    // Relevance / avoid keyword dumping: 2
    if (skills.length <= 50) score += 2;
    else feedback.push("Prioritize the skills most relevant to the roles you are targeting.");

    return {
        score: Math.min(score, ATS_SCORING.skills),
        maxScore: ATS_SCORING.skills,
        feedback
    };
}

// ============================================
// GITHUB - 15
// ============================================
// Current version scores GitHub evidence present
// in the resume. Live GitHub inspection will be a
// separate integration layer.
// ============================================

function scoreGithub(resume) {

    let score = 0;
    const feedback = [];
    const github = textOf(resume.github);
    const projects = resume.projects || [];

    if (!github) {
        feedback.push("Add your GitHub profile so recruiters can verify your technical work.");
        return { score: 0, maxScore: ATS_SCORING.github, feedback };
    }

    // Profile exists: 3
    score += 3;

    // Valid GitHub URL: 2
    if (hasUrl(github) && github.toLowerCase().includes("github.com/")) score += 2;
    else feedback.push("Use a complete GitHub profile URL.");

    // Project repositories: 5
    const githubProjects = countProjectGithubLinks(projects);

    if (githubProjects >= 2) score += 5;
    else if (githubProjects === 1) {
        score += 3;
        feedback.push("Link more of your strongest projects to GitHub.");
    } else {
        feedback.push("Link your projects to GitHub so your technical work can be verified.");
    }

    // Technical proof: 3
    const projectsWithTech = projects.filter(project =>
        hasItems(project && project.technologies)
    ).length;

    if (projectsWithTech >= 2 && githubProjects >= 1) score += 3;
    else if (projectsWithTech >= 1 && githubProjects >= 1) score += 2;
    else feedback.push("Connect GitHub repositories with clearly documented project technologies.");

    // Portfolio completeness signal: 2
    if (githubProjects >= 2 && projects.length >= 2) score += 2;
    else feedback.push("Build a stronger public GitHub portfolio with multiple polished projects.");

    return {
        score: Math.min(score, ATS_SCORING.github),
        maxScore: ATS_SCORING.github,
        feedback
    };
}

// ============================================
// LINKEDIN - 10
// ============================================
// Current version scores LinkedIn readiness from
// the parsed resume. Live LinkedIn inspection will
// be added later.
// ============================================

function scoreLinkedin(resume) {

    let score = 0;
    const feedback = [];
    const linkedin = textOf(resume.linkedin);

    if (!linkedin) {
        feedback.push("Add your LinkedIn profile to strengthen your professional presence.");
        return { score: 0, maxScore: ATS_SCORING.linkedin, feedback };
    }

    // Profile exists: 3
    score += 3;

    // Valid LinkedIn URL: 2
    if (hasUrl(linkedin) && linkedin.toLowerCase().includes("linkedin.com/")) score += 2;
    else feedback.push("Use a complete LinkedIn profile URL.");

    // Profile content that should be reflected on LinkedIn: 3
    if (textOf(resume.summary).length >= 50) score += 1;
    else feedback.push("Use a strong professional summary/About section on LinkedIn.");

    if (hasItems(resume.experience)) score += 1;
    else feedback.push("Keep your LinkedIn experience section complete.");

    if (hasItems(resume.skills)) score += 1;
    else feedback.push("Add your important technical skills to LinkedIn.");

    // Consistency signals: 2
    if (hasItems(resume.education)) score += 1;
    if (hasItems(resume.certifications)) score += 1;

    return {
        score: Math.min(score, ATS_SCORING.linkedin),
        maxScore: ATS_SCORING.linkedin,
        feedback
    };
}

// ============================================
// RESUME CONTENT - 10
// ============================================

function scoreContent(resume) {

    let score = 0;
    const feedback = [];
    const resumeText = JSON.stringify(resume).toLowerCase();

    // Summary: 3
    if (textOf(resume.summary).length >= 50) score += 3;
    else feedback.push("Add a concise, role-focused professional summary.");

    // Achievements: 3
    if (hasItems(resume.achievements)) {
        score += 2;
        const achievementText = combinedText(resume.achievements);

        if (
            /\b\d+(?:\.\d+)?\s*(%|x|users?|projects?|tasks?|hours?|minutes?|seconds?)\b/i.test(achievementText) ||
            /\b(winner|rank|award|hackathon|certified|top)\b/i.test(achievementText)
        ) score += 1;
        else feedback.push("Make achievements more measurable where possible.");
    } else {
        feedback.push("Add measurable achievements or accomplishments.");
    }

    // Metrics: 2
    if (/\b\d+(?:\.\d+)?\s*(%|x|users?|projects?|tasks?|hours?|minutes?|seconds?)\b/i.test(resumeText)) score += 2;
    else feedback.push("Use numbers and measurable results to show impact.");

    // Professional depth: 2
    if (hasItems(resume.experience) && hasItems(resume.projects)) score += 2;
    else feedback.push("Balance professional experience with practical project evidence.");

    return {
        score: Math.min(score, ATS_SCORING.content),
        maxScore: ATS_SCORING.content,
        feedback
    };
}

// ============================================
// EDUCATION - 5
// ============================================

function scoreEducation(resume) {

    let score = 0;
    const feedback = [];
    const education = resume.education || [];

    if (!education.length) {
        feedback.push("Add your educational qualifications.");
        return { score: 0, maxScore: ATS_SCORING.education, feedback };
    }

    score += 3;
    const educationText = combinedText(education);

    if (/university|college|institute/.test(educationText)) score += 1;
    if (/b\.tech|btech|b\.e|degree|bachelor|master|m\.tech|mtech/.test(educationText)) score += 1;

    return {
        score: Math.min(score, ATS_SCORING.education),
        maxScore: ATS_SCORING.education,
        feedback
    };
}

// ============================================
// CERTIFICATIONS - 5
// ============================================

function scoreCertifications(resume) {

    let score = 0;
    const feedback = [];
    const certifications = resume.certifications || [];

    if (!certifications.length) {
        feedback.push("Add relevant certifications when they strengthen your target role.");
        return { score: 0, maxScore: ATS_SCORING.certifications, feedback };
    }

    score += 3;
    if (certifications.length >= 2) score += 1;
    if (certifications.length >= 3) score += 1;

    return {
        score: Math.min(score, ATS_SCORING.certifications),
        maxScore: ATS_SCORING.certifications,
        feedback
    };
}

// ============================================
// GRADE
// ============================================

function calculateGrade(score) {

    if (score >= 90) return { grade: "A+", status: "Excellent" };
    if (score >= 80) return { grade: "A", status: "Very Good" };
    if (score >= 70) return { grade: "B", status: "Good" };
    if (score >= 60) return { grade: "C", status: "Average" };
    if (score >= 50) return { grade: "D", status: "Needs Improvement" };
    return { grade: "F", status: "Weak" };
}

// ============================================
// FULL SCORE
// ============================================

function calculateFullATSScore(resume) {

    const projects = scoreProjects(resume);
    const experience = scoreExperience(resume);
    const skills = scoreSkills(resume);
    const github = scoreGithub(resume);
    const linkedin = scoreLinkedin(resume);
    const content = scoreContent(resume);
    const education = scoreEducation(resume);
    const certifications = scoreCertifications(resume);

    const total =
        projects.score +
        experience.score +
        skills.score +
        github.score +
        linkedin.score +
        content.score +
        education.score +
        certifications.score;

    const gradeInfo = calculateGrade(total);

    return {
        total,
        maxScore: 100,
        percentage: total,
        grade: gradeInfo.grade,
        status: gradeInfo.status,

        sections: {
            projects: projects.score,
            experience: experience.score,
            skills: skills.score,
            github: github.score,
            linkedin: linkedin.score,
            content: content.score,
            education: education.score,
            certifications: certifications.score
        },

        maxSections: {
            projects: projects.maxScore,
            experience: experience.maxScore,
            skills: skills.maxScore,
            github: github.maxScore,
            linkedin: linkedin.maxScore,
            content: content.maxScore,
            education: education.maxScore,
            certifications: certifications.maxScore
        },

        feedback: [
            ...projects.feedback,
            ...experience.feedback,
            ...skills.feedback,
            ...github.feedback,
            ...linkedin.feedback,
            ...content.feedback,
            ...education.feedback,
            ...certifications.feedback
        ]
    };
}
