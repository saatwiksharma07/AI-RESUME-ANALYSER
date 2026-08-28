// GO RESUME — LINKEDIN EVIDENCE ENGINE V9
// Uses the HttpOnly LinkedIn session cookie created by /api/linkedin/callback.
// Candidate mode is explicit and versioned so stale settings from older builds
// cannot silently force every normal analysis to score LinkedIn as zero.
(function installLinkedInEvidenceEngine() {
    const MAX = 10;
    const MODE_KEY = "goResume.linkedin.mode.v2";
    const LEGACY_MODE_KEY = "goResume.linkedin.mode";
    const DEFAULT_MODE = "own";
    const text = v => String(v ?? "").trim();
    const normalize = v => text(v).toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const compact = v => normalize(v).replace(/\s/g, "");
    const clamp = (v, max = MAX) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));

    function getMode() {
        try {
            // Ignore the old mode key. Earlier versions could leave "candidate"
            // in sessionStorage and silently make LinkedIn score 0 forever.
            const value = sessionStorage.getItem(MODE_KEY);
            return value === "candidate" ? "candidate" : DEFAULT_MODE;
        } catch (_) { return DEFAULT_MODE; }
    }

    function setMode(mode) {
        const value = mode === "candidate" ? "candidate" : DEFAULT_MODE;
        try {
            sessionStorage.setItem(MODE_KEY, value);
            sessionStorage.removeItem(LEGACY_MODE_KEY);
        } catch (_) {}
        window.goResumeLinkedInMode = value;
        document.documentElement.dataset.linkedinMode = value;
        return value;
    }

    function installModeSelector() {
        if (document.getElementById("goResumeLinkedInMode")) return;
        const uploadSection = document.getElementById("upload");
        if (!uploadSection) return;
        const box = document.createElement("div");
        box.id = "goResumeLinkedInMode";
        box.style.cssText = "max-width:900px;margin:18px auto 0;padding:18px 20px;border:1px solid rgba(255,255,255,.10);border-radius:16px;background:rgba(255,255,255,.035);text-align:left";
        box.innerHTML = `<div style="font-weight:700;font-size:16px;margin-bottom:5px">LinkedIn analysis mode</div><div style="opacity:.72;font-size:13px;margin-bottom:14px">Choose whether the connected LinkedIn account belongs to the resume owner or whether you are reviewing another candidate.</div><div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" data-linkedin-mode="own" style="border:1px solid rgba(255,255,255,.16);border-radius:10px;padding:10px 14px;background:rgba(99,102,241,.18);color:inherit;cursor:pointer;font-weight:600">👤 My Resume</button><button type="button" data-linkedin-mode="candidate" style="border:1px solid rgba(255,255,255,.16);border-radius:10px;padding:10px 14px;background:rgba(255,255,255,.05);color:inherit;cursor:pointer;font-weight:600">📄 Someone Else's Resume</button></div><div id="goResumeLinkedInModeNote" style="margin-top:12px;font-size:12px;opacity:.72"></div>`;
        uploadSection.querySelector(".upload-box")?.insertAdjacentElement("afterend", box);
        const refresh = mode => {
            box.querySelectorAll("[data-linkedin-mode]").forEach(button => {
                const active = button.dataset.linkedinMode === mode;
                button.style.background = active ? "rgba(99,102,241,.22)" : "rgba(255,255,255,.05)";
                button.style.borderColor = active ? "rgba(129,140,248,.55)" : "rgba(255,255,255,.16)";
            });
            const note = document.getElementById("goResumeLinkedInModeNote");
            if (note) note.textContent = mode === "candidate"
                ? "Candidate mode: the connected LinkedIn account is not used as candidate evidence."
                : "My Resume mode: authenticated LinkedIn evidence is awarded only when it matches the resume owner.";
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
        const common = lt.filter(x => rt.includes(x)).length;
        if (common >= 2) return true;
        if (lt[0] === rt[0] && lt[lt.length - 1] === rt[rt.length - 1]) return true;
        return lt[0] === rt[0] && lt[1]?.[0] === rt[1]?.[0];
    }

    function notVerified(message, mode = getMode()) {
        return { available:false, verified:false, score:0, maxScore:MAX, mode, status:mode === "candidate" ? "Candidate mode" : "Not verified", profile:{}, feedback:[message || "Connect LinkedIn to verify your professional identity and calculate this score."], strengths:[], checks:[] };
    }

    function candidateModeEvidence(resume) {
        const hasUrl = /linkedin\.com\//i.test(text(resume?.linkedin));
        return { available:false, verified:false, score:0, maxScore:MAX, mode:"candidate", status:"Candidate mode", profile:{}, feedback:["Candidate mode is active: the connected LinkedIn account is not used as candidate evidence.", hasUrl ? "The resume contains a LinkedIn URL; it is treated as candidate-provided information only." : "No LinkedIn profile URL was found in the resume."], strengths:hasUrl ? ["A candidate LinkedIn URL was supplied in the resume."] : [], checks:[{label:"Connected account used as candidate evidence",verified:false,points:0},{label:"LinkedIn URL supplied in resume",verified:hasUrl,points:0}] };
    }

    function calculateLinkedInEvidenceScore(resume, response) {
        const mode = getMode();
        if (mode === "candidate") return candidateModeEvidence(resume);
        if (!response || response.connected !== true || !response.profile) return notVerified("No authenticated LinkedIn session was found. Connect LinkedIn and run the analysis again.");
        const r = resume || {}, p = response.profile || {};
        const feedback = [], strengths = [], checks = [];
        let rawScore = 2;
        checks.push({label:"Authenticated LinkedIn connection",verified:true,points:2});
        strengths.push("LinkedIn was authenticated through the official OAuth flow.");
        if (text(p.sub)) { rawScore += 2; checks.push({label:"Verified LinkedIn member identity",verified:true,points:2}); strengths.push("LinkedIn returned an authenticated member identity."); }
        else checks.push({label:"Verified LinkedIn member identity",verified:false,points:0});
        const candidates = [p.name,[p.given_name,p.family_name].filter(Boolean).join(" "),p.localizedName].map(text).filter(Boolean);
        const nameMatched = candidates.some(candidate => nameMatch(r.name,candidate));
        const resumeEmail = text(r.email).toLowerCase();
        const linkedEmail = text(p.email).toLowerCase();
        const emailMatched = !!resumeEmail && !!linkedEmail && resumeEmail === linkedEmail;
        if (nameMatched) { rawScore += 2; checks.push({label:"Resume ↔ LinkedIn name match",verified:true,points:2}); strengths.push("The LinkedIn name matches the resume identity."); }
        else checks.push({label:"Resume ↔ LinkedIn name match",verified:false,points:0});
        if (emailMatched) { rawScore += 1; checks.push({label:"Resume ↔ LinkedIn email match",verified:true,points:1}); strengths.push("The available LinkedIn email matches the resume email."); }
        else checks.push({label:"Resume ↔ LinkedIn email match",verified:false,points:0});
        if (text(p.picture)) { rawScore += 1; checks.push({label:"LinkedIn identity image",verified:true,points:1}); }
        else checks.push({label:"LinkedIn identity image",verified:false,points:0});
        const urlPresent = /linkedin\.com\//i.test(text(r.linkedin));
        if (urlPresent) { rawScore += 2; checks.push({label:"LinkedIn URL supplied in resume",verified:true,points:2}); strengths.push("The resume contains a LinkedIn profile URL."); }
        else checks.push({label:"LinkedIn URL supplied in resume",verified:false,points:0});
        const identityMatched = nameMatched || emailMatched;
        if (!identityMatched) feedback.push("The connected LinkedIn account could not be confidently tied to this resume, so authenticated evidence was not awarded.");
        return { available:true, verified:identityMatched, score:identityMatched ? clamp(rawScore) : 0, rawScore:clamp(rawScore), maxScore:MAX, mode:"own", status:identityMatched ? "Identity verified" : "Identity mismatch", profile:{name:text(p.name),given_name:text(p.given_name),family_name:text(p.family_name),email:text(p.email),picture:text(p.picture),connectedAt:p.connectedAt || null}, feedback:[...new Set(feedback)], strengths:[...new Set(strengths)], checks };
    }

    async function fetchLinkedInEvidence(resume) {
        const mode = getMode();
        if (mode === "candidate") return candidateModeEvidence(resume);
        try {
            const response = await fetch("/api/linkedin/me", { credentials:"same-origin", cache:"no-store", headers:{Accept:"application/json"} });
            if (!response.ok) return notVerified("LinkedIn verification is currently unavailable. Please reconnect LinkedIn and try again.");
            return calculateLinkedInEvidenceScore(resume, await response.json());
        } catch (error) {
            console.warn("GO RESUME LinkedIn Analysis: verification request failed.", error);
            return notVerified("LinkedIn verification could not be reached during this analysis.");
        }
    }

    function logLinkedInAnalysis(analysis) {
        const a = analysis || notVerified();
        console.group("GO RESUME LinkedIn Analysis");
        console.log("Mode:",a.mode || getMode());
        console.log("Available:",!!a.available,"Verified:",!!a.verified,"Status:",a.status || "Unknown");
        console.log(`Score: ${Number(a.score)||0} / ${Number(a.maxScore)||MAX}`);
        console.table((a.checks || []).map(c => ({Check:c.label,Verified:!!c.verified,Points:Number(c.points)||0})));
        if ((a.feedback||[]).length) console.warn("Feedback:",a.feedback);
        console.groupEnd();
        return a;
    }

    window.fetchLinkedInEvidence = async resume => logLinkedInAnalysis(await fetchLinkedInEvidence(resume));
    window.calculateLinkedInEvidenceScore = calculateLinkedInEvidenceScore;
    window.logLinkedInAnalysis = logLinkedInAnalysis;
    window.goResumeLinkedInMode = getMode();
    window.setGoResumeLinkedInMode = setMode;

    window.applyLinkedInEvidenceToATSResult = function(result,evidence) {
        if (!result) return result;
        const analysis = evidence || notVerified();
        const career = result.careerProfileResult || result;
        const sections = {...(result.careerSections || career.careerSections || career.sections || {})};
        const previousLinkedIn = clamp(sections.linkedin,MAX);
        const newLinkedIn = clamp(analysis.score,MAX);
        sections.linkedin = newLinkedIn;
        const baseTotal = Number(result.careerProfileScore ?? career.careerProfileScore ?? career.total ?? 0) || 0;
        const total = analysis.mode === "candidate" ? clamp(baseTotal,100) : clamp(baseTotal - previousLinkedIn + newLinkedIn,100);
        result.linkedinAnalysis = analysis;
        result.linkedinVerificationAvailable = !!analysis.verified;
        result.linkedinAnalysisMode = analysis.mode || getMode();
        result.careerSections = sections;
        result.careerProfileScore = total;
        result.careerScore = total;
        if (result.careerProfileResult && typeof result.careerProfileResult === "object") { result.careerProfileResult.sections=sections; result.careerProfileResult.total=total; result.careerProfileResult.percentage=total; }
        result.feedback = [...new Set([...(result.feedback||[]),...(analysis.feedback||[])])].slice(0,15);
        console.log(`GO RESUME LinkedIn evidence applied: ${previousLinkedIn} → ${newLinkedIn} points; Career Profile Score: ${total}; Mode: ${analysis.mode || getMode()}`);
        return result;
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",installModeSelector);
    else installModeSelector();
    console.log("GO RESUME LinkedIn Evidence Engine V9 loaded successfully.");
})();
