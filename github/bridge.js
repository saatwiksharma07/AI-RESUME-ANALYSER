// ============================================
// GO RESUME — GITHUB + LINKEDIN ANALYSIS BRIDGE V22
// ============================================
(function installExternalAnalysisBridge() {
    let analyzerPromise = null;
    function setStage(stage, detail) { try { if (typeof window.goResumeAnalysisProgress === "function") window.goResumeAnalysisProgress(stage, detail); } catch (_) {} }
    function nextFrame() { return new Promise(resolve => requestAnimationFrame(() => resolve())); }
    function withTimeout(promise, ms, label) { let timer; const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} took too long and was skipped for this run.`)), ms); }); return Promise.race([Promise.resolve(promise), timeout]).finally(() => clearTimeout(timer)); }
    function scoreGrade(score) { if (score >= 90) return "A+"; if (score >= 85) return "A"; if (score >= 75) return "B"; if (score >= 65) return "C"; if (score >= 50) return "D"; return "F"; }
    function scoreStatus(score) { if (score >= 90) return "Excellent"; if (score >= 80) return "Very Good"; if (score >= 70) return "Good"; if (score >= 60) return "Needs Improvement"; return "Needs Major Improvement"; }
    function isGitHubApplicable(policy) { return Number(policy?.sections?.github) > 0 || policy?.applicability?.github === "high" || policy?.applicability?.github === "medium"; }
    function isLinkedInApplicable(policy) { return Number(policy?.sections?.linkedin) > 0 || ["high", "medium", "optional"].includes(policy?.applicability?.linkedin); }
    function recalculateCareerScore(result) {
        const sections = result.careerSections || {};
        const max = result.careerSectionMax || result.careerProfileResult?.sectionMax || {};
        const rawMax = Object.values(max).reduce((sum, value) => sum + (Number(value) || 0), 0);
        const rawTotal = Object.entries(sections).reduce((sum, [key, value]) => sum + (Number(max[key]) > 0 ? (Number(value) || 0) : 0), 0);
        const total = rawMax ? Math.max(0, Math.min(100, Math.round(rawTotal / rawMax * 100))) : 0;
        result.careerProfileScore = total; result.careerScore = total; result.careerGrade = scoreGrade(total); result.careerStatus = scoreStatus(total);
        if (result.careerProfileResult && typeof result.careerProfileResult === "object") { result.careerProfileResult.total = total; result.careerProfileResult.percentage = total; result.careerProfileResult.grade = scoreGrade(total); result.careerProfileResult.status = scoreStatus(total); result.careerProfileResult.sections = sections; result.careerProfileResult.sectionMax = max; }
        return result;
    }
    function applyGitHubProjectEvidence(result, analysis, policy, candidate) {
        const projectMax = Number(result.careerSectionMax?.projects) || 0;
        const applicable = (policy?.type === "technology" || policy?.type === "design") && projectMax > 0;
        const matches = Array.isArray(analysis?.projectMatches) ? analysis.projectMatches : [];
        const matched = matches.filter(x => Number(x?.confidence) >= 55);
        const only = Array.isArray(analysis?.githubOnlyProjects) ? analysis.githubOnlyProjects : [];
        const sections = result.careerSections || result.careerProfileResult?.sections;
        if (!sections || !applicable) {
            result.externalProjectEvidence = { applicable:false, contributedScore:0, matchedResumeProjects:matched, githubOnlyProjects:only };
            return result;
        }
        // Only GitHub repositories that were NOT already matched to a resume
        // project can add external project evidence. This prevents double-counting.
        const quality = only.map(repo => {
            let points = 1;
            if (repo.description) points++;
            if (repo.language) points++;
            if (Number(repo.stars) > 0) points++;
            return Math.min(4, points);
        });
        const externalPoints = Math.min(projectMax, quality.reduce((a,b) => a + b, 0));
        const before = Math.max(0, Number(sections.projects) || 0);
        const after = Math.min(projectMax, before + externalPoints);
        sections.projects = after;
        result.careerSections = sections;
        result.externalProjectEvidence = {
            applicable:true,
            contributedScore:Math.max(0, after - before),
            matchedResumeProjects:matched,
            githubOnlyProjects:only,
            message: only.length
                ? `${only.length} GitHub project(s) were found outside the resume project list and contributed external project evidence.`
                : (matched.length ? `${matched.length} resume project(s) were verified on GitHub; no duplicate project points were added.` : "No additional GitHub project evidence was strong enough to add project points.")
        };
        if (only.length) {
            const feedback = result.careerProfileResult?.feedback || [];
            feedback.push(result.externalProjectEvidence.message);
            if (result.careerProfileResult) result.careerProfileResult.feedback = [...new Set(feedback)];
        }
        return recalculateCareerScore(result);
    }
    function synchronizeGitHubScore(finalResult, githubAnalysis) {
        const result = finalResult || {}; const max = Number(result.careerSectionMax?.github) || 0; const liveScore = max ? Math.max(0, Math.min(max, Math.round(Number(githubAnalysis?.score) || 0))) : 0; const sections = result.careerSections || result.careerProfileResult?.sections;
        if (sections && typeof sections === "object") { sections.github = liveScore; result.careerSections = sections; recalculateCareerScore(result); }
        result.githubAnalysis = githubAnalysis; return result;
    }
    function applyLinkedInAdaptiveScore(result, evidence) {
        const max = Number(result.careerSectionMax?.linkedin) || 0; const sections = result.careerSections || result.careerProfileResult?.sections;
        result.linkedinAnalysis = evidence;
        if (!sections || max <= 0) return result;
        sections.linkedin = Math.max(0, Math.min(max, Math.round(Number(evidence?.score) || 0)));
        result.careerSections = sections;
        return recalculateCareerScore(result);
    }
    function updateGitHubBadge() {
        const root = document.getElementById("goResumeAnalysisReport"); if (!root) return; const github = window.latestATSResult?.githubAnalysis; const metrics = github?.metrics || {}; const verified = Boolean(github?.available && github?.verified !== false && metrics.username); const badge = root.querySelector(".gr-live-badge"); if (!badge) return;
        badge.textContent = verified ? "● Verified from public GitHub" : "● GitHub could not be verified"; badge.title = verified ? `Verified GitHub account: ${metrics.username}` : (github?.feedback?.[0] || "No valid public GitHub profile was verified for this analysis.");
        if (!verified) { badge.style.background = "rgba(251,191,36,.10)"; badge.style.borderColor = "rgba(251,191,36,.20)"; }
    }
    function loadAnalyzer() {
        if (typeof window.analyzeGitHubProfileV7 === "function") return Promise.resolve();
        if (analyzerPromise) return analyzerPromise;
        analyzerPromise = new Promise((resolve, reject) => {
            const existing = document.querySelector('script[data-github-analyzer-v7="true"]');
            if (existing) { if (typeof window.analyzeGitHubProfileV7 === "function") return resolve(); existing.addEventListener("load", resolve, { once: true }); existing.addEventListener("error", () => reject(new Error("GitHub V7 analyzer could not be loaded.")), { once: true }); return; }
            const script = document.createElement("script"); script.src = "../github/analyzer-v7.js?v=3"; script.async = true; script.dataset.githubAnalyzerV7 = "true"; script.onload = resolve; script.onerror = () => reject(new Error("GitHub V7 analyzer could not be loaded.")); document.head.appendChild(script);
        }); return analyzerPromise;
    }
    function getLinkedInFallback(message, applicable = true) { return { available: false, verified: false, applicable, score: 0, maxScore: applicable ? 10 : 0, mode: "own", status: applicable ? "Not verified" : "Not required", feedback: applicable ? [message || "Connect LinkedIn to verify professional identity and calculate this score."] : [], strengths: [], checks: [] }; }
    async function getLinkedInEvidence(candidate, policy) {
        if (!isLinkedInApplicable(policy)) return getLinkedInFallback("", false);
        if (typeof window.fetchLinkedInEvidence !== "function") return getLinkedInFallback("LinkedIn evidence engine is unavailable.");
        try { return await withTimeout(window.fetchLinkedInEvidence(candidate), 3500, "LinkedIn verification"); } catch (error) { return getLinkedInFallback(error.message || "LinkedIn verification was unavailable."); }
    }
    async function getGitHubAnalysis(candidate, policy) {
        if (!isGitHubApplicable(policy)) return { analysis: { available: false, verified: false, applicable: false, score: 0, maxScore: 0, feedback: [], strengths: [], metrics: {}, projectMatches: [], githubOnlyProjects: [] }, error: null };
        try { await withTimeout(loadAnalyzer(), 3000, "GitHub V7 analyzer loading"); if (typeof window.analyzeGitHubProfileV7 !== "function") throw new Error("GitHub V7 analyzer API is unavailable."); const analysis = await withTimeout(window.analyzeGitHubProfileV7(candidate.github || "", candidate), 10000, "GitHub verification"); analysis.applicable = true; return { analysis, error: null }; } catch (error) { return { analysis: null, error }; }
    }
    window.calculateFullATSScoreAsync = async function (resume) {
        const candidate = resume || {}; if (typeof window.calculateFullATSScore !== "function") throw new Error("ATS scoring engine is not loaded.");
        setStage("Preparing analysis", "Calculating the resume scores..."); await nextFrame();
        let finalResult = window.calculateFullATSScore(candidate); const policy = finalResult.profile || window.detectResumeProfile?.(candidate) || { sections: { github: 3, linkedin: 2 }, applicability: { github: "high", linkedin: "medium" } };
        const githubApplicable = isGitHubApplicable(policy); const linkedinApplicable = isLinkedInApplicable(policy);
        setStage("Checking profile relevance", `Detected career profile: ${policy.label || policy.type || "General Professional"}.`); await nextFrame();
        const [githubResult, linkedinEvidence] = await Promise.all([getGitHubAnalysis(candidate, policy), getLinkedInEvidence(candidate, policy)]);
        if (githubResult.analysis) {
            setStage("Verifying GitHub evidence", "Matching resume projects and skills with public GitHub evidence..."); await nextFrame();
            finalResult.githubAnalysis = githubResult.analysis;
            finalResult.githubOnlyProjects = githubResult.analysis.githubOnlyProjects || [];
            finalResult.projectMatches = githubResult.analysis.projectMatches || [];
            finalResult = synchronizeGitHubScore(finalResult, githubResult.analysis);
            finalResult = applyGitHubProjectEvidence(finalResult, githubResult.analysis, policy, candidate);
        } else {
            finalResult.githubAnalysis = { available: false, verified: false, applicable: githubApplicable, score: 0, maxScore: Number(finalResult.careerSectionMax?.github) || 0, feedback: githubApplicable ? [githubResult.error?.message || "Live GitHub verification was unavailable."] : [], strengths: [], metrics: { username: candidate.github || "" }, projectMatches: [], githubOnlyProjects: [] };
            finalResult = synchronizeGitHubScore(finalResult, finalResult.githubAnalysis);
            finalResult = applyGitHubProjectEvidence(finalResult, finalResult.githubAnalysis, policy, candidate);
        }
        window.linkedinEvidence = linkedinEvidence;
        finalResult = applyLinkedInAdaptiveScore(finalResult, linkedinEvidence);
        finalResult.externalEvidenceComplete = true;
        finalResult.externalEvidenceChecks = { github: { applicable: githubApplicable, checked: githubApplicable }, linkedin: { applicable: linkedinApplicable, checked: linkedinApplicable } };
        setStage("Finalizing report", "Preparing your final results..."); window.latestATSResult = finalResult; await nextFrame();
        if (typeof window.renderGoResumeReport === "function") { window.renderGoResumeReport(finalResult); updateGitHubBadge(); }
        if (linkedinApplicable && typeof window.renderLinkedInEvidenceReport === "function") window.renderLinkedInEvidenceReport();
        window.dispatchEvent(new Event("goResumeExternalAnalysisReady")); return finalResult;
    };
    window.waitForGitHubAnalyzer = loadAnalyzer;
})();
