// GO RESUME — LINKEDIN EVIDENCE ENGINE V12
(function installLinkedInEvidenceEngine() {
    const MAX = 10;
    const MODE_KEY = "goResume.linkedin.mode.v4";
    const DEFAULT_MODE = "candidate";
    const text = value => String(value ?? "").trim();
    const normalize = value => text(value).toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const compact = value => normalize(value).replace(/\s/g, "");
    const clamp = (value, max = MAX) => Math.max(0, Math.min(max, Math.round(Number(value) || 0)));

    function getMode() {
        try { return sessionStorage.getItem(MODE_KEY) === "own" ? "own" : DEFAULT_MODE; }
        catch (_) { return DEFAULT_MODE; }
    }

    function setMode(mode) {
        const value = mode === "own" ? "own" : DEFAULT_MODE;
        try { sessionStorage.setItem(MODE_KEY, value); } catch (_) {}
        window.goResumeLinkedInMode = value;
        document.documentElement.dataset.linkedinMode = value;
        return value;
    }

    function installModeSelector() {
        if (document.getElementById("goResumeLinkedInMode")) return;
        const upload = document.getElementById("upload");
        if (!upload) return;
        const box = document.createElement("div");
        box.id = "goResumeLinkedInMode";
        box.style.cssText = "max-width:900px;margin:18px auto 0;padding:18px 20px;border:1px solid rgba(255,255,255,.10);border-radius:16px;background:rgba(255,255,255,.035);text-align:left";
        box.innerHTML = `<div style="font-weight:700;font-size:16px;margin-bottom:5px">LinkedIn analysis mode</div><div style="opacity:.72;font-size:13px;margin-bottom:14px">Choose how the connected LinkedIn account should be used for this resume.</div><div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" data-linkedin-mode="candidate" style="border:1px solid rgba(255,255,255,.16);border-radius:10px;padding:10px 14px;background:rgba(99,102,241,.18);color:inherit;cursor:pointer;font-weight:600">📄 Someone Else's Resume</button><button type="button" data-linkedin-mode="own" style="border:1px solid rgba(255,255,255,.16);border-radius:10px;padding:10px 14px;background:rgba(255,255,255,.05);color:inherit;cursor:pointer;font-weight:600">👤 My Resume</button></div><div id="goResumeLinkedInModeNote" style="margin-top:12px;font-size:12px;opacity:.72"></div>`;
        upload.querySelector(".upload-box")?.insertAdjacentElement("afterend", box);
        const refresh = mode => {
            box.querySelectorAll("[data-linkedin-mode]").forEach(button => {
                const active = button.dataset.linkedinMode === mode;
                button.style.background = active ? "rgba(99,102,241,.22)" : "rgba(255,255,255,.05)";
                button.style.borderColor = active ? "rgba(129,140,248,.55)" : "rgba(255,255,255,.16)";
            });
            const note = document.getElementById("goResumeLinkedInModeNote");
            if (note) note.textContent = mode === "candidate"
                ? "Someone else's resume: your connected LinkedIn is used as authenticated reviewer/source evidence and does not need to match the candidate."
                : "My Resume: LinkedIn evidence is awarded only when it matches the resume owner.";
        };
        box.querySelectorAll("[data-linkedin-mode]").forEach(button => button.addEventListener("click", () => refresh(setMode(button.dataset.linkedinMode))));
        refresh(setMode(getMode()));
    }

    function nameMatch(a, b) {
        const left = normalize(a), right = normalize(b);
        if (!left || !right) return false;
        if (left === right || compact(left) === compact(right)) return true;
        const lt = left.split(" ").filter(Boolean), rt = right.split(" ").filter(Boolean);
        if (lt.length < 2 || rt.length < 2) return false;
        const common = lt.filter(token => rt.includes(token)).length;
        return common >= 2 || (lt[0] === rt[0] && lt[lt.length - 1] === rt[rt.length - 1]);
    }

    function unavailable(message, mode = getMode()) {
        return { available: false, verified: false, score: 0, maxScore: MAX, mode, status: "Not connected", profile: {}, feedback: [message || "Connect LinkedIn to calculate LinkedIn evidence."], strengths: [], checks: [] };
    }

    function reviewerEvidence(response) {
        const profile = response?.profile || {};
        const checks = [], strengths = [], feedback = [];
        let score = 0;
        const connected = response?.connected === true;
        if (connected) { score += 4; checks.push({ label: "Authenticated LinkedIn connection", verified: true, points: 4 }); strengths.push("LinkedIn is connected through the official OAuth session."); }
        else checks.push({ label: "Authenticated LinkedIn connection", verified: false, points: 0 });
        if (text(profile.sub)) { score += 2; checks.push({ label: "Verified LinkedIn member identity", verified: true, points: 2 }); strengths.push("LinkedIn returned an authenticated member identity."); }
        else checks.push({ label: "Verified LinkedIn member identity", verified: false, points: 0 });
        if (text(profile.name) || text(profile.given_name) || text(profile.family_name)) { score += 2; checks.push({ label: "LinkedIn profile identity available", verified: true, points: 2 }); }
        else checks.push({ label: "LinkedIn profile identity available", verified: false, points: 0 });
        if (text(profile.picture)) { score += 1; checks.push({ label: "LinkedIn identity image available", verified: true, points: 1 }); }
        else checks.push({ label: "LinkedIn identity image available", verified: false, points: 0 });
        if (profile.connectedAt) { score += 1; checks.push({ label: "Authenticated session timestamp", verified: true, points: 1 }); }
        else checks.push({ label: "Authenticated session timestamp", verified: false, points: 0 });
        return { available: connected, verified: connected, score: connected ? clamp(score) : 0, maxScore: MAX, mode: "candidate", status: connected ? "LinkedIn evidence available" : "Not connected", profile: { name: text(profile.name), given_name: text(profile.given_name), family_name: text(profile.family_name), email: text(profile.email), picture: text(profile.picture), connectedAt: profile.connectedAt || null }, feedback, strengths, checks };
    }

    function ownerEvidence(resume, response) {
        const profile = response?.profile || {};
        if (!response || response.connected !== true || !response.profile) return unavailable("No authenticated LinkedIn session was found. Connect LinkedIn and run the analysis again.", "own");
        const checks = [], strengths = [], feedback = [];
        let raw = 2;
        checks.push({ label: "Authenticated LinkedIn connection", verified: true, points: 2 });
        if (text(profile.sub)) { raw += 2; checks.push({ label: "Verified LinkedIn member identity", verified: true, points: 2 }); }
        const candidates = [profile.name, [profile.given_name, profile.family_name].filter(Boolean).join(" "), profile.localizedName].map(text).filter(Boolean);
        const nameMatched = candidates.some(candidate => nameMatch(resume?.name, candidate));
        const emailMatched = !!text(resume?.email) && !!text(profile.email) && text(resume.email).toLowerCase() === text(profile.email).toLowerCase();
        if (nameMatched) { raw += 2; checks.push({ label: "Resume ↔ LinkedIn name match", verified: true, points: 2 }); }
        else checks.push({ label: "Resume ↔ LinkedIn name match", verified: false, points: 0 });
        if (emailMatched) { raw += 1; checks.push({ label: "Resume ↔ LinkedIn email match", verified: true, points: 1 }); }
        else checks.push({ label: "Resume ↔ LinkedIn email match", verified: false, points: 0 });
        if (text(profile.picture)) { raw += 1; checks.push({ label: "LinkedIn identity image", verified: true, points: 1 }); }
        if (/linkedin\.com\//i.test(text(resume?.linkedin))) { raw += 2; checks.push({ label: "LinkedIn URL supplied in resume", verified: true, points: 2 }); }
        const matched = nameMatched || emailMatched;
        if (!matched) feedback.push("The connected LinkedIn account does not match this resume owner. Use Someone Else's Resume mode when reviewing another candidate.");
        return { available: true, verified: matched, score: matched ? clamp(raw) : 0, rawScore: clamp(raw), maxScore: MAX, mode: "own", status: matched ? "Identity verified" : "Identity mismatch", profile: { name: text(profile.name), given_name: text(profile.given_name), family_name: text(profile.family_name), email: text(profile.email), picture: text(profile.picture), connectedAt: profile.connectedAt || null }, feedback, strengths, checks };
    }

    async function fetchLinkedInEvidence(resume) {
        const mode = getMode();
        try {
            const response = await fetch("/api/linkedin/me", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } });
            if (!response.ok) return unavailable("LinkedIn verification is currently unavailable. Please connect or reconnect LinkedIn and try again.", mode);
            const payload = await response.json();
            return mode === "own" ? ownerEvidence(resume, payload) : reviewerEvidence(payload);
        } catch (error) {
            console.warn("GO RESUME LinkedIn verification request failed.");
            return unavailable("LinkedIn verification could not be reached during this analysis.", mode);
        }
    }

    function logLinkedInAnalysis(analysis) {
        return analysis || unavailable();
    }

    function calculateLinkedInEvidenceScore(resume, response) {
        return getMode() === "own" ? ownerEvidence(resume, response) : reviewerEvidence(response);
    }

    window.fetchLinkedInEvidence = async resume => logLinkedInAnalysis(await fetchLinkedInEvidence(resume));
    window.calculateLinkedInEvidenceScore = calculateLinkedInEvidenceScore;
    window.logLinkedInAnalysis = logLinkedInAnalysis;
    window.goResumeLinkedInMode = getMode();
    window.setGoResumeLinkedInMode = setMode;

    window.applyLinkedInEvidenceToATSResult = function (result, evidence) {
        if (!result) return result;
        const analysis = evidence || unavailable();
        const career = result.careerProfileResult || result;
        const sections = { ...(result.careerSections || career.careerSections || career.sections || {}) };
        const previous = clamp(sections.linkedin);
        const next = clamp(analysis.score);
        sections.linkedin = next;
        const base = Number(result.careerProfileScore ?? career.careerProfileScore ?? career.total ?? 0) || 0;
        const total = clamp(base - previous + next, 100);
        result.linkedinAnalysis = analysis;
        result.linkedinVerificationAvailable = !!analysis.available;
        result.linkedinAnalysisMode = analysis.mode || getMode();
        result.careerSections = sections;
        result.careerProfileScore = total;
        result.careerScore = total;
        if (result.careerProfileResult && typeof result.careerProfileResult === "object") {
            result.careerProfileResult.sections = sections;
            result.careerProfileResult.total = total;
            result.careerProfileResult.percentage = total;
        }
        return result;
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", installModeSelector);
    else installModeSelector();
    console.log("GO RESUME LinkedIn Evidence Engine V12 loaded successfully.");
})();
