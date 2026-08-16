// ============================================
// ATS SCORING ENGINE
// ============================================
//
// This file calculates the detailed 100-point
// ATS score of a resume.
//
// Parser  →  Structured Resume
//              ↓
//        Scoring Engine
//              ↓
//        ATS Score / 100
// ============================================


// ============================================
// SCORE CONFIGURATION
// ============================================

const ATS_SCORING = {

    contact: 10,

    structure: 15,

    skills: 15,

    experience: 20,

    projects: 15,

    education: 10,

    certifications: 5,

    content: 10

};


// ============================================
// HELPER
// ============================================

function hasItems(value) {

    return Array.isArray(value) && value.length > 0;

}


// ============================================
// CONTACT SCORE
// Maximum: 10
// ============================================

function scoreContact(resume) {

    let score = 0;
    const feedback = [];

    // Name
    if (
        resume.name &&
        resume.name !== "Name Not Found"
    ) {
        score += 2;
    } else {
        feedback.push("Add your full name.");
    }


    // Email
    if (
        resume.email &&
        resume.email !== "Email Not Found"
    ) {
        score += 2;
    } else {
        feedback.push("Add a professional email address.");
    }


    // Phone
    if (
        resume.phone &&
        resume.phone !== "Phone Not Found"
    ) {
        score += 2;
    } else {
        feedback.push("Add your phone number.");
    }


    // LinkedIn
    if (resume.linkedin) {
        score += 2;
    } else {
        feedback.push("Add your LinkedIn profile.");
    }


    // GitHub
    if (resume.github) {
        score += 2;
    } else {
        feedback.push("Add your GitHub profile.");
    }


    return {
        score,
        maxScore: ATS_SCORING.contact,
        feedback
    };

}


// ============================================
// STRUCTURE SCORE
// Maximum: 15
// ============================================

function scoreStructure(resume) {

    let score = 0;
    const feedback = [];


    // Skills
    if (hasItems(resume.skills)) {

        score += 3;

    } else {

        feedback.push("Add a Skills section.");

    }


    // Education
    if (hasItems(resume.education)) {

        score += 3;

    } else {

        feedback.push("Add an Education section.");

    }


    // Experience
    if (hasItems(resume.experience)) {

        score += 3;

    } else {

        feedback.push("Add a Work Experience section.");

    }


    // Projects
    if (hasItems(resume.projects)) {

        score += 2;

    } else {

        feedback.push("Add a Projects section.");

    }


    // Certifications
    if (hasItems(resume.certifications)) {

        score += 2;

    } else {

        feedback.push("Add Certifications.");

    }


    // Languages
    if (hasItems(resume.languages)) {

        score += 2;

    } else {

        feedback.push("Add the languages you know.");

    }


    return {
        score,
        maxScore: ATS_SCORING.structure,
        feedback
    };

}


// ============================================
// SKILLS SCORE
// Maximum: 15
// ============================================

function scoreSkills(resume) {

    let score = 0;
    const feedback = [];

    const skills = resume.skills || [];


    // No skills
    if (!skills.length) {

        feedback.push(
            "Add relevant technical and professional skills."
        );

        return {
            score: 0,
            maxScore: ATS_SCORING.skills,
            feedback
        };

    }


    // 1–4 skills
    if (skills.length >= 1) {

        score += 5;

    }


    // 5–9 skills
    if (skills.length >= 5) {

        score += 5;

    }


    // 10+ skills
    if (skills.length >= 10) {

        score += 5;

    }


    if (skills.length < 5) {

        feedback.push(
            "Add more relevant skills to improve keyword coverage."
        );

    }


    return {
        score,
        maxScore: ATS_SCORING.skills,
        feedback
    };

}


// ============================================
// EXPERIENCE SCORE
// Maximum: 20
// ============================================

function scoreExperience(resume) {

    let score = 0;
    const feedback = [];

    const experience = resume.experience || [];


    if (!experience.length) {

        feedback.push(
            "Add relevant work experience, internships, or practical experience."
        );

        return {
            score: 0,
            maxScore: ATS_SCORING.experience,
            feedback
        };

    }


    // Experience exists
    score += 8;


    // Multiple experiences
    if (experience.length >= 2) {

        score += 4;

    }


    // Check descriptions
    const hasDescriptions = experience.some(item => {

        return (
            item.description &&
            item.description.trim().length > 50
        );

    });


    if (hasDescriptions) {

        score += 4;

    } else {

        feedback.push(
            "Add detailed descriptions to your experience."
        );

    }


    // Check for action-oriented content
    const experienceText = JSON.stringify(experience).toLowerCase();

    const actionWords = [

        "developed",
        "built",
        "created",
        "implemented",
        "designed",
        "managed",
        "led",
        "improved",
        "optimized",
        "developed",
        "analyzed"

    ];


    const hasActionWord = actionWords.some(word =>
        experienceText.includes(word)
    );


    if (hasActionWord) {

        score += 4;

    } else {

        feedback.push(
            "Use strong action verbs such as developed, implemented, designed, or optimized."
        );

    }


    return {
        score,
        maxScore: ATS_SCORING.experience,
        feedback
    };

}


// ============================================
// PROJECTS SCORE
// Maximum: 15
// ============================================

function scoreProjects(resume) {

    let score = 0;
    const feedback = [];

    const projects = resume.projects || [];


    if (!projects.length) {

        feedback.push(
            "Add projects that demonstrate your practical skills."
        );

        return {
            score: 0,
            maxScore: ATS_SCORING.projects,
            feedback
        };

    }


    // At least one project
    score += 5;


    // Multiple projects
    if (projects.length >= 2) {

        score += 3;

    }


    // Technologies
    const hasTechnologies = projects.some(project => {

        return (
            Array.isArray(project.technologies) &&
            project.technologies.length > 0
        );

    });


    if (hasTechnologies) {

        score += 3;

    } else {

        feedback.push(
            "Mention the technologies used in your projects."
        );

    }


    // Project description
    const hasDescription = projects.some(project => {

        return (
            project.description &&
            project.description.trim().length > 30
        );

    });


    if (hasDescription) {

        score += 2;

    } else {

        feedback.push(
            "Add meaningful descriptions to your projects."
        );

    }


    // GitHub / live demo
    const hasLinks = projects.some(project => {

        return project.github || project.live;

    });


    if (hasLinks) {

        score += 2;

    } else {

        feedback.push(
            "Add GitHub or live-demo links to your projects when available."
        );

    }


    return {
        score,
        maxScore: ATS_SCORING.projects,
        feedback
    };

}


// ============================================
// EDUCATION SCORE
// Maximum: 10
// ============================================

function scoreEducation(resume) {

    let score = 0;
    const feedback = [];

    const education = resume.education || [];


    if (!education.length) {

        feedback.push(
            "Add your educational qualifications."
        );

        return {
            score: 0,
            maxScore: ATS_SCORING.education,
            feedback
        };

    }


    // Education exists
    score += 6;


    // Multiple education records
    if (education.length >= 2) {

        score += 2;

    }


    // Check whether useful details exist
    const educationText = JSON.stringify(education).toLowerCase();

    if (
        educationText.includes("university") ||
        educationText.includes("college") ||
        educationText.includes("b.tech") ||
        educationText.includes("btech") ||
        educationText.includes("b.e") ||
        educationText.includes("degree")
    ) {

        score += 2;

    } else {

        feedback.push(
            "Include your degree, institution, and relevant academic details."
        );

    }


    return {
        score,
        maxScore: ATS_SCORING.education,
        feedback
    };

}


// ============================================
// CERTIFICATIONS SCORE
// Maximum: 5
// ============================================

function scoreCertifications(resume) {

    let score = 0;
    const feedback = [];

    const certifications = resume.certifications || [];


    if (!certifications.length) {

        feedback.push(
            "Add relevant certifications if you have them."
        );

        return {
            score: 0,
            maxScore: ATS_SCORING.certifications,
            feedback
        };

    }


    score += 3;


    if (certifications.length >= 2) {

        score += 2;

    }


    return {
        score,
        maxScore: ATS_SCORING.certifications,
        feedback
    };

}


// ============================================
// CONTENT QUALITY SCORE
// Maximum: 10
// ============================================

function scoreContent(resume) {

    let score = 0;
    const feedback = [];

    const resumeText = JSON.stringify(resume).toLowerCase();


    // Summary
    if (
        resume.summary &&
        resume.summary.trim().length >= 50
    ) {

        score += 3;

    } else {

        feedback.push(
            "Add a concise professional summary."
        );

    }


    // Achievements
    if (hasItems(resume.achievements)) {

        score += 2;

    } else {

        feedback.push(
            "Add measurable achievements or accomplishments."
        );

    }


    // Languages
    if (hasItems(resume.languages)) {

        score += 1;

    }


    // Interests
    if (hasItems(resume.interests)) {

        score += 1;

    }


    // Numbers / metrics
    const hasNumbers = /\b\d+(?:%|x|\+)?\b/.test(
        resumeText
    );


    if (hasNumbers) {

        score += 3;

    } else {

        feedback.push(
            "Use measurable results such as percentages, numbers, or performance improvements."
        );

    }


    return {
        score,
        maxScore: ATS_SCORING.content,
        feedback
    };

}


// ============================================
// GRADE
// ============================================

function calculateGrade(score) {

    if (score >= 90) {

        return {
            grade: "A+",
            status: "Excellent"
        };

    }

    if (score >= 80) {

        return {
            grade: "A",
            status: "Very Good"
        };

    }

    if (score >= 70) {

        return {
            grade: "B",
            status: "Good"
        };

    }

    if (score >= 60) {

        return {
            grade: "C",
            status: "Average"
        };

    }

    return {
        grade: "D",
        status: "Needs Improvement"
    };

}


// ============================================
// FULL ATS SCORE
// ============================================

function calculateFullATSScore(resume) {

    const contact = scoreContact(resume);

    const structure = scoreStructure(resume);

    const skills = scoreSkills(resume);

    const experience = scoreExperience(resume);

    const projects = scoreProjects(resume);

    const education = scoreEducation(resume);

    const certifications = scoreCertifications(resume);

    const content = scoreContent(resume);


    // Calculate total
    const total =
        contact.score +
        structure.score +
        skills.score +
        experience.score +
        projects.score +
        education.score +
        certifications.score +
        content.score;


    const gradeInfo = calculateGrade(total);


    return {

        total,

        maxScore: 100,

        percentage: total,

        grade: gradeInfo.grade,

        status: gradeInfo.status,


        sections: {

            contact: contact.score,

            structure: structure.score,

            skills: skills.score,

            experience: experience.score,

            projects: projects.score,

            education: education.score,

            certifications: certifications.score,

            content: content.score

        },


        feedback: [

            ...contact.feedback,

            ...structure.feedback,

            ...skills.feedback,

            ...experience.feedback,

            ...projects.feedback,

            ...education.feedback,

            ...certifications.feedback,

            ...content.feedback

        ]

    };

}