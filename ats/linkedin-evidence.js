// ============================================
// GO RESUME — LINKEDIN EVIDENCE ENGINE V2
// ============================================
// This module scores only evidence returned by LinkedIn's authenticated
// OpenID Connect userinfo endpoint. A LinkedIn URL in a resume is NOT proof.
//
// Current self-serve identity data is limited to member identity fields such
// as name, email and profile picture. We deliberately do not invent headline,
// experience, education, skills or project data that the API has not returned.
// ============================================

(function installLinkedInEvidenceEngine() {
    const MAX = 10;

    function clamp(value, max = MAX) {
        return Math.max(0, Math.min(max, Math.round(Number(value) || 0)));
    }

    function text(value) {
        return String(value ?? "").trim();
    }

    function normalize(value) {
        return text(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    }

    function sameName(a, b) {
        const left = normalize(a);
        const right = normalize(b);
        if (!left || !right) return false;
        if (left === right) return true;
        const leftParts = left.split(/\s+/).filter(Boolean);
        const rightParts = right.split(/\s+/).filter(Boolean);
        const overlap = leftParts.filter(part => rightParts.includes(part)).length;
        return overlap >= Math.min(2, leftParts.length, rightParts.length);
    }

    function sameEmail(a, b) {
        const left = text(a).toLowerCase();
        const right = text(b).toLowerCase();
        return !!left && !!right && left === right;
    }

    function notVerified(message) {
        return {
            available: false,
            verified: false,
            score: 0,
            maxScore: MAX,
            status: "Not verified",
            feedback: [message || "Connect LinkedIn to verify your professional identity and calculate this score."],
            strengths: [],
            checks: []
        };
    }

    function calculateLinkedInEvidenceScore(resume, response) {
        if (!response || response.connected !== true || !response.profile) {
            return notVerified();
        }

        const r = resume || {};
        const p = response.profile || {};
        let score = 0;
        const feedback = [];
        const strengths = [];
        const checks = [];

        // 2 — authenticated connection.
        score += 2;
        checks.push({ label: "Authenticated LinkedIn connection", verified: true, points: 2 });
        strengths.push("LinkedIn was authenticated through the official OAuth flow.");

        // 2 — LinkedIn returned a member identity.
        if (text(p.sub)) {
            score += 2;
            checks.push({ label: "Verified LinkedIn member identity", verified: true, points: 2 });
            strengths.push("LinkedIn returned an authenticated member identity.");
        } else {
            checks.push({ label: "Verified LinkedIn member identity", verified: false, points: 0 });
            feedback.push("LinkedIn did not return a member identifier.");
        }

        // 2 — resume name matches LinkedIn identity.
        if (sameName(r.name, p.name)) {
            score += 2;
            checks.push({ label: "Resume ↔ LinkedIn name match", verified: true, points: 2 });
            strengths.push("The LinkedIn name matches the resume identity.");
        } else {
            checks.push({ label: "Resume ↔ LinkedIn name match", verified: false, points: 0 });
            feedback.push("The LinkedIn name could not be confidently matched to the resume name.");
        }

        // 1 — email match, only when LinkedIn exposes an email.
        if (sameEmail(r.email, p.email)) {
            score += 1;
            checks.push({ label: "Resume ↔ LinkedIn email match", verified: true, points: 1 });
            strengths.push("The available LinkedIn email matches the resume email.");
        } else if (text(p.email)) {
            checks.push({ label: "Resume ↔ LinkedIn email match", verified: false, points: 0 });
            feedback.push("The available LinkedIn email does not match the resume email.");
        } else {
            checks.push({ label: "Resume ↔ LinkedIn email match", verified: false, points: 0 });
        }

        // 1 — LinkedIn returned a profile image.
        if (text(p.picture)) {
            score += 1;
            checks.push({ label: "LinkedIn identity image", verified: true, points: 1 });
        } else {
            checks.push({ label: "LinkedIn identity image", verified: false, points: 0 });
        }

        // 2 — resume contains the LinkedIn URL associated with this candidate.
        if (/linkedin\.com\//i.test(text(r.linkedin))) {
            score += 2;
            checks.push({ label: "LinkedIn URL supplied in resume", verified: true, points: 2 });
            strengths.push("The resume contains a LinkedIn profile URL.");
        } else {
            checks.push({ label: "LinkedIn URL supplied in resume", verified: false, points: 0 });
            feedback.push("Add the LinkedIn profile URL to the resume.");
        }

        return {
            available: true,
            verified: true,
            score: clamp(score),
            maxScore: MAX,
            status: "Identity verified",
            profile: {
                name: text(p.name),
                email: text(p.email),
                picture: text(p.picture),
                connectedAt: p.connectedAt || null
            },
            feedback: [...new Set(feedback)],
            strengths: [...new Set(strengths)],
            checks
        };
    }

    async function fetchLinkedInEvidence(resume) {
        try {
            const response = await fetch("/api/linkedin/me", {
                credentials: "same-origin",
                cache: "no-store"
            });
            if (!response.ok) return notVerified();
            const data = await response.json();
            return calculateLinkedInEvidenceScore(resume, data);
        } catch (_) {
            return notVerified("LinkedIn verification could not be reached during this analysis.");
        }
    }

    window.fetchLinkedInEvidence = fetchLinkedInEvidence;
    window.calculateLinkedInEvidenceScore = calculateLinkedInEvidenceScore;

    window.applyLinkedInEvidenceToATSResult = function(result, evidence) {
        if (!result) return result;

        const analysis = evidence || notVerified();
        const career = result.careerProfileResult || result;
        const sections = { ...(result.careerSections || career.careerSections || career.sections || {}) };
        const previousLinkedIn = clamp(sections.linkedin, MAX);
        const newLinkedIn = clamp(analysis.score, MAX);
        sections.linkedin = newLinkedIn;

        const baseTotal = Number(result.careerProfileScore ?? career.careerProfileScore ?? career.total ?? 0) || 0;
        const total = clamp(baseTotal - previousLinkedIn + newLinkedIn, 100);

        result.linkedinAnalysis = analysis;
        result.linkedinVerificationAvailable = !!analysis.verified;
        result.careerSections = sections;
        result.careerProfileScore = total;
        result.careerScore = total;

        if (result.careerProfileResult && result.careerProfileResult.sections) {
            result.careerProfileResult.sections = sections;
            result.careerProfileResult.total = total;
            result.careerProfileResult.percentage = total;
        }

        result.feedback = [...new Set([
            ...(result.feedback || []),
            ...(analysis.feedback || [])
        ])].slice(0, 15);

        return result;
    };
})();
