// ===================================
// ATS ENGINE
// ===================================

const ATS = {

    // ===================================
    // Contact Information Score (10 Marks)
    // ===================================

    calculateContactScore(resume) {

        let score = 0;
        const feedback = [];

        // Name
        if (resume.name !== "Name Not Found") {
            score += 2;
        } else {
            feedback.push("Add your full name.");
        }

        // Email
        if (resume.email !== "Email Not Found") {
            score += 2;
        } else {
            feedback.push("Add a professional email address.");
        }

        // Phone
        if (resume.phone !== "Phone Not Found") {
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
            feedback
        };

    },

    // ===================================
    // Resume Sections Score (15 Marks)
    // ===================================

    calculateSectionScore(resume) {

        let score = 0;
        const feedback = [];

        // Skills
        if (resume.skills.length > 0) {
            score += 3;
        } else {
            feedback.push("Add a Skills section.");
        }

        // Education
        if (resume.education.length > 0) {
            score += 3;
        } else {
            feedback.push("Add an Education section.");
        }

        // Experience
        if (resume.experience.length > 0) {
            score += 3;
        } else {
            feedback.push("Add a Work Experience section.");
        }

        // Projects
        if (resume.projects.length > 0) {
            score += 2;
        } else {
            feedback.push("Add a Projects section.");
        }

        // Certifications
        if (resume.certifications.length > 0) {
            score += 2;
        } else {
            feedback.push("Add Certifications.");
        }

        // Languages
        if (resume.languages.length > 0) {
            score += 2;
        } else {
            feedback.push("Add Languages known.");
        }

        return {
            score,
            feedback
        };

    },

    // ===================================
    // Final ATS Score
    // ===================================

    calculateATSScore(resume) {

        const result = {

            totalScore: 0,

            maxScore: 100,

            grade: "",

            status: "",

            sections: {},

            strengths: [],

            weaknesses: [],

            feedback: []

        };

        // -------------------------------
        // Contact Analysis
        // -------------------------------

        const contact = this.calculateContactScore(resume);

        result.sections.contact = contact.score;
        result.totalScore += contact.score;
        result.feedback.push(...contact.feedback);

        // -------------------------------
        // Resume Section Analysis
        // -------------------------------

        const sections = this.calculateSectionScore(resume);

        result.sections.structure = sections.score;
        result.totalScore += sections.score;
        result.feedback.push(...sections.feedback);

        // -------------------------------
        // Grade
        // -------------------------------

        if (result.totalScore >= 90) {

            result.grade = "A+";
            result.status = "Excellent";

        }

        else if (result.totalScore >= 80) {

            result.grade = "A";
            result.status = "Very Good";

        }

        else if (result.totalScore >= 70) {

            result.grade = "B";
            result.status = "Good";

        }

        else if (result.totalScore >= 60) {

            result.grade = "C";
            result.status = "Average";

        }

        else {

            result.grade = "D";
            result.status = "Needs Improvement";

        }

        return result;

    }

};