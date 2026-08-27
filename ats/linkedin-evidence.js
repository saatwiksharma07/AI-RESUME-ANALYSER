// GO RESUME — LINKEDIN EVIDENCE ENGINE V6
// Resume-bound verification with robust name normalization and diagnostic identity data.
(function installLinkedInEvidenceEngine() {
    const MAX = 10;
    const TOKEN_KEY = "goResume.linkedin.token";
    const clamp = (v, max = MAX) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
    const text = v => String(v ?? "").trim();
    const normalize = v => text(v).toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const compact = v => normalize(v).replace(/\s/g, "");

    function nameMatch(a, b) {
        const left = normalize(a), right = normalize(b);
        if (!left || !right) return false;
        if (left === right || compact(left) === compact(right)) return true;

        const lt = left.split(" ").filter(Boolean), rt = right.split(" ").filter(Boolean);
        if (lt.length >= 2 && rt.length >= 2) {
            const common = lt.filter(x => rt.includes(x)).length;
            if (common >= 2) return true;
            if (lt[0] === rt[0] && lt[lt.length - 1] === rt[rt.length - 1]) return true;
            const initials = (xs, ys) => xs.length >= 2 && ys.length >= 2 && xs[0] === ys[0] && xs[1][0] === ys[1][0];
            if (initials(lt, rt) || initials(rt, lt)) return true;
        }
        return false;
    }

    const sameEmail = (a, b) => {
        const l = text(a).toLowerCase(), r = text(b).toLowerCase();
        return !!l && !!r && l === r;
    };

    function notVerified(message) {
        return {
            available: false, verified: false, score: 0, maxScore: MAX,
            status: "Not verified",
            feedback: [message || "Connect LinkedIn to verify your professional identity and calculate this score."],
            strengths: [], checks: []
        };
    }

    function getToken() {
        try { return sessionStorage.getItem(TOKEN_KEY) || ""; } catch (_) { return ""; }
    }

    function logLinkedInAnalysis(analysis) {
        const a = analysis || notVerified();
        console.group("GO RESUME LinkedIn Analysis");
        console.log("Available:", !!a.available);
        console.log("Verified:", !!a.verified);
        console.log("Status:", a.status || "Unknown");
        console.log(`Score: ${Number(a.score) || 0} / ${Number(a.maxScore) || MAX}`);
        if (a.profile) console.log("Identity data:", a.profile);
        console.table((a.checks || []).map(c => ({ Check: c.label, Verified: !!c.verified, Points: Number(c.points) || 0 })));
        if ((a.feedback || []).length) console.warn("Feedback:", a.feedback);
        if ((a.strengths || []).length) console.log("Strengths:", a.strengths);
        console.groupEnd();
        return a;
    }

    function calculateLinkedInEvidenceScore(resume, response) {
        if (!response || response.connected !== true || !response.profile) return notVerified();
        const r = resume || {}, p = response.profile || {};
        let rawScore = 0;
        const feedback = [], strengths = [], checks = [];

        rawScore += 2;
        checks.push({ label: "Authenticated LinkedIn connection", verified: true, points: 2 });
        strengths.push("LinkedIn was authenticated through the official OAuth flow.");

        if (text(p.sub)) {
            rawScore += 2;
            checks.push({ label: "Verified LinkedIn member identity", verified: true, points: 2 });
            strengths.push("LinkedIn returned an authenticated member identity.");
        } else {
            checks.push({ label: "Verified LinkedIn member identity", verified: false, points: 0 });
            feedback.push("LinkedIn did not return a member identifier.");
        }

        const linkedInNameCandidates = [p.name, [p.given_name, p.family_name].filter(Boolean).join(" "), p.localizedName].map(text).filter(Boolean);
        const nameMatchResult = linkedInNameCandidates.some(candidate => nameMatch(r.name, candidate));
        const emailMatch = sameEmail(r.email, p.email);

        if (nameMatchResult) {
            rawScore += 2;
            checks.push({ label: "Resume ↔ LinkedIn name match", verified: true, points: 2 });
            strengths.push("The LinkedIn name matches the resume identity after normalization.");
        } else {
            checks.push({ label: "Resume ↔ LinkedIn name match", verified: false, points: 0 });
            feedback.push("The LinkedIn name could not be confidently matched to the resume name.");
        }

        if (emailMatch) {
            rawScore += 1;
            checks.push({ label: "Resume ↔ LinkedIn email match", verified: true, points: 1 });
            strengths.push("The available LinkedIn email matches the resume email.");
        } else if (text(p.email)) {
            checks.push({ label: "Resume ↔ LinkedIn email match", verified: false, points: 0 });
            feedback.push("The available LinkedIn email does not match the resume email.");
        } else {
            checks.push({ label: "Resume ↔ LinkedIn email match", verified: false, points: 0 });
        }

        if (text(p.picture)) {
            rawScore += 1;
            checks.push({ label: "LinkedIn identity image", verified: true, points: 1 });
        } else checks.push({ label: "LinkedIn identity image", verified: false, points: 0 });

        if (/linkedin\.com\//i.test(text(r.linkedin))) {
            rawScore += 2;
            checks.push({ label: "LinkedIn URL supplied in resume", verified: true, points: 2 });
            strengths.push("The resume contains a LinkedIn profile URL.");
        } else {
            checks.push({ label: "LinkedIn URL supplied in resume", verified: false, points: 0 });
            feedback.push("Add the LinkedIn profile URL to the resume.");
        }

        // An authenticated account is not automatically evidence for this resume.
        // A strong resume identity match is still required before awarding points.
        const resumeIdentityMatched = nameMatchResult || emailMatch;
        if (!resumeIdentityMatched) {
            feedback.unshift("The connected LinkedIn account could not be confidently tied to this resume, so LinkedIn evidence was not awarded.");
        }

        return {
            available: true,
            verified: resumeIdentityMatched,
            score: resumeIdentityMatched ? clamp(rawScore) : 0,
            rawScore: clamp(rawScore),
            maxScore: MAX,
            status: resumeIdentityMatched ? "Identity verified" : "Identity mismatch",
            profile: {
                name: text(p.name),
                given_name: text(p.given_name),
                family_name: text(p.family_name),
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
            const token = getToken();
            const response = await fetch("/api/linkedin/me", {
                credentials: "same-origin", cache: "no-store",
                headers: token ? { Authorization: `Bearer ${token}` } : {}
            });
            if (!response.ok) {
                console.warn("GO RESUME LinkedIn Analysis: profile endpoint returned", response.status);
                return logLinkedInAnalysis(notVerified("LinkedIn verification is currently unavailable. Please reconnect LinkedIn and try again."));
            }
            const data = await response.json();
            if (!data?.connected && token) try { sessionStorage.removeItem(TOKEN_KEY); } catch (_) {}
            return logLinkedInAnalysis(calculateLinkedInEvidenceScore(resume, data));
        } catch (error) {
            console.warn("GO RESUME LinkedIn Analysis: verification request failed.", error);
            return logLinkedInAnalysis(notVerified("LinkedIn verification could not be reached during this analysis."));
        }
    }

    window.fetchLinkedInEvidence = fetchLinkedInEvidence;
    window.calculateLinkedInEvidenceScore = calculateLinkedInEvidenceScore;
    window.logLinkedInAnalysis = logLinkedInAnalysis;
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
        result.feedback = [...new Set([...(result.feedback || []), ...(analysis.feedback || [])])].slice(0, 15);
        console.log(`GO RESUME LinkedIn evidence applied: ${previousLinkedIn} → ${newLinkedIn} points; Career Profile Score: ${total}`);
        return result;
    };

    console.log("GO RESUME LinkedIn Evidence Engine V6 loaded successfully.");
})();
