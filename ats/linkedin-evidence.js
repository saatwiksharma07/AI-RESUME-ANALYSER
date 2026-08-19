// ============================================
// GO RESUME — LINKEDIN EVIDENCE SCORING V1
// ============================================
// LinkedIn must NEVER receive points merely because a URL exists in the resume.
// Until an authenticated/verified LinkedIn evidence object is available, the
// LinkedIn Career Profile section is explicitly 0/10 and marked unverified.
// ============================================

(function installLinkedInEvidenceScoring() {
    const MAX = 10;

    function clamp(value, max = MAX) {
        return Math.max(0, Math.min(max, Math.round(Number(value) || 0)));
    }

    function text(value) {
        return String(value || "").trim();
    }

    function verifiedEvidence(evidence) {
        return Boolean(evidence && evidence.verified === true);
    }

    // Evidence scoring is intentionally conservative. A field earns points only
    // when LinkedIn actually supplied/verified that field; resume fields alone
    // are never used as a substitute for LinkedIn data.
    function calculateLinkedInEvidenceScore(evidence) {
        if (!verifiedEvidence(evidence)) {
            return {
                score: 0,
                maxScore: MAX,
                verified: false,
                status: "Not verified",
                feedback: ["Connect LinkedIn to verify your professional profile and calculate this score."]
            };
        }

        let score = 0;
        const feedback = [];

        // Identity / profile connection — 2 points.
        if (text(evidence.name) || text(evidence.memberId)) score += 1;
        if (text(evidence.profileUrl)) score += 1;

        // Headline — 1 point.
        if (text(evidence.headline).length >= 8) score += 1;
        else feedback.push("Add a clear professional headline to LinkedIn.");

        // About / summary — 1 point.
        if (text(evidence.about).length >= 80) score += 1;
        else feedback.push("Add a concise LinkedIn About section.");

        // Experience — 2 points.
        if (Array.isArray(evidence.experience) && evidence.experience.length) score += 2;
        else feedback.push("Add relevant experience to LinkedIn.");

        // Education — 1 point.
        if (Array.isArray(evidence.education) && evidence.education.length) score += 1;
        else feedback.push("Add your education to LinkedIn.");

        // Skills — 1 point.
        if (Array.isArray(evidence.skills) && evidence.skills.length >= 3) score += 1;
        else feedback.push("Add your most relevant skills to LinkedIn.");

        // Certifications/projects/other professional evidence — 1 point.
        if ((Array.isArray(evidence.certifications) && evidence.certifications.length) ||
            (Array.isArray(evidence.projects) && evidence.projects.length)) score += 1;
        else feedback.push("Add certifications or project evidence when relevant.");

        return {
            score: clamp(score),
            maxScore: MAX,
            verified: true,
            status: "Verified",
            feedback: [...new Set(feedback)]
        };
    }

    window.calculateLinkedInEvidenceScore = calculateLinkedInEvidenceScore;

    window.applyLinkedInEvidenceToATSResult = function(result, evidence) {
        if (!result) return result;

        const analysis = calculateLinkedInEvidenceScore(evidence);
        const careerSections = {
            ...(result.careerSections || {}),
            linkedin: analysis.score
        };

        const careerTotal = Object.values(careerSections)
            .reduce((sum, value) => sum + (Number(value) || 0), 0);

        result.linkedinAnalysis = analysis;
        result.linkedinVerificationAvailable = analysis.verified;
        result.careerSections = careerSections;
        result.careerProfileScore = clamp(careerTotal, 100);
        result.careerScore = result.careerProfileScore;
        result.atsResumeScore = Number(result.resumeScore ?? result.total ?? 0);
        result.resumeScore = result.atsResumeScore;

        if (analysis.feedback.length) {
            result.feedback = [
                ...(result.feedback || []),
                ...analysis.feedback
            ].filter((item, index, array) => array.indexOf(item) === index);
        }

        return result;
    };
})();
