// ============================================
// GO RESUME — GITHUB + LINKEDIN ANALYSIS BRIDGE V15
// ============================================
// External checks are independent, bounded and yield to the UI.
// One run produces one final result only after all bounded checks finish.

(function installExternalAnalysisBridge() {
    let analyzerPromise = null;

    function setStage(stage, detail) {
        try { if (typeof window.goResumeAnalysisProgress === "function") window.goResumeAnalysisProgress(stage, detail); } catch (_) {}
    }
    function nextFrame() { return new Promise(resolve => requestAnimationFrame(() => resolve())); }
    function withTimeout(promise, ms, label) {
        let timer;
        const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} took too long and was skipped for this run.`)), ms); });
        return Promise.race([Promise.resolve(promise), timeout]).finally(() => clearTimeout(timer));
    }
    function scoreGrade(score) {
        if (score >= 90) return "A+"; if (score >= 85) return "A"; if (score >= 75) return "B";
        if (score >= 65) return "C"; if (score >= 50) return "D"; return "F";
    }
    function scoreStatus(score) {
        if (score >= 90) return "Excellent"; if (score >= 80) return "Very Good"; if (score >= 70) return "Good";
        if (score >= 60) return "Needs Improvement"; return "Needs Major Improvement";
    }

    function synchronizeGitHubScore(finalResult, githubAnalysis) {
        const result = finalResult || {};
        const liveScore = Math.max(0, Math.min(15, Math.round(Number(githubAnalysis?.score) || 0)));
        const sections = result.careerSections || result.careerProfileResult?.sections;
        if (sections && typeof sections === "object") {
            sections.github = liveScore;
            result.careerSections = sections;
            const total = Object.values(sections).reduce((sum, value) => sum + (Number(value) || 0), 0);
            const careerScore = Math.max(0, Math.min(100, Math.round(total)));
            result.careerProfileScore = careerScore;
            result.careerScore = careerScore;
            result.careerGrade = scoreGrade(careerScore);
            result.careerStatus = scoreStatus(careerScore);
            if (result.careerProfileResult && typeof result.careerProfileResult === "object") {
                result.careerProfileResult.total = careerScore;
                result.careerProfileResult.percentage = careerScore;
                result.careerProfileResult.grade = scoreGrade(careerScore);
                result.careerProfileResult.status = scoreStatus(careerScore);
                result.careerProfileResult.sections = sections;
            }
        }
        result.githubAnalysis = githubAnalysis;
        return result;
    }

    function updateGitHubBadge() {
        const root = document.getElementById("goResumeAnalysisReport");
        if (!root) return;
        const github = window.latestATSResult?.githubAnalysis;
        const metrics = github?.metrics || {};
        const verified = Boolean(github?.available && github?.verified !== false && metrics.username);
        const badge = root.querySelector(".gr-live-badge");
        if (!badge) return;
        badge.textContent = verified ? "● Verified from public GitHub" : "● GitHub could not be verified";
        badge.title = verified ? `Verified GitHub account: ${metrics.username}` : "No valid public GitHub profile was verified for this analysis.";
        if (!verified) { badge.style.background = "rgba(251,191,36,.10)"; badge.style.borderColor = "rgba(251,191,36,.20)"; }
    }

    function loadAnalyzer() {
        if (typeof window.analyzeGitHubProfile === "function" && typeof window.applyGitHubAnalysisToATSResult === "function") return Promise.resolve();
        if (analyzerPromise) return analyzerPromise;
        analyzerPromise = new Promise((resolve, reject) => {
            const existing = document.querySelector('script[data-github-analyzer="true"]');
            if (existing) {
                if (typeof window.analyzeGitHubProfile === "function") return resolve();
                existing.addEventListener("load", resolve, { once:true });
                existing.addEventListener("error", () => reject(new Error("GitHub analyzer could not be loaded.")), { once:true });
                return;
            }
            const script = document.createElement("script");
            script.src = "../github/analyzer-v6.js?v=12";
            script.async = true;
            script.dataset.githubAnalyzer = "true";
            script.onload = resolve;
            script.onerror = () => reject(new Error("GitHub analyzer could not be loaded."));
            document.head.appendChild(script);
        });
        return analyzerPromise;
    }

    function getLinkedInFallback(message) {
        return { available:false, verified:false, score:0, maxScore:10, mode:"own", status:"Not verified", feedback:[message || "Connect LinkedIn to verify your professional identity and calculate this score."], strengths:[], checks:[] };
    }
    async function getLinkedInEvidence(candidate) {
        if (typeof window.fetchLinkedInEvidence !== "function") return getLinkedInFallback("LinkedIn evidence engine is unavailable.");
        try { return await withTimeout(window.fetchLinkedInEvidence(candidate), 3500, "LinkedIn verification"); }
        catch (error) { return getLinkedInFallback(error.message || "LinkedIn verification was unavailable."); }
    }
    async function getGitHubAnalysis(candidate) {
        try {
            await withTimeout(loadAnalyzer(), 3000, "GitHub analyzer loading");
            if (typeof window.analyzeGitHubProfile !== "function" || typeof window.applyGitHubAnalysisToATSResult !== "function") throw new Error("GitHub analyzer API is unavailable.");
            const analysis = await withTimeout(window.analyzeGitHubProfile(candidate.github || "", candidate), 8500, "GitHub verification");
            return { analysis, error:null };
        } catch (error) { return { analysis:null, error }; }
    }

    window.calculateFullATSScoreAsync = async function(resume) {
        const candidate = resume || {};
        if (typeof window.calculateFullATSScore !== "function") throw new Error("ATS scoring engine is not loaded.");
        setStage("Preparing analysis", "Calculating the resume scores...");
        await nextFrame();
        let finalResult = window.calculateFullATSScore(candidate);
        setStage("Checking GitHub", "Checking GitHub and LinkedIn at the same time...");
        await nextFrame();
        const [githubResult, linkedinEvidence] = await Promise.all([getGitHubAnalysis(candidate), getLinkedInEvidence(candidate)]);

        if (githubResult.analysis) {
            setStage("Verifying projects", "Matching resume projects with public GitHub evidence...");
            await nextFrame();
            finalResult = window.applyGitHubAnalysisToATSResult(finalResult, githubResult.analysis);
            finalResult = synchronizeGitHubScore(finalResult, githubResult.analysis);
        } else {
            finalResult.githubAnalysis = { available:false, verified:false, score:0, maxScore:15, feedback:[githubResult.error?.message || "Live GitHub verification was unavailable."], strengths:[], metrics:{}, projectMatches:[] };
            finalResult = synchronizeGitHubScore(finalResult, finalResult.githubAnalysis);
        }

        window.linkedinEvidence = linkedinEvidence;
        if (typeof window.applyLinkedInEvidenceToATSResult === "function") finalResult = window.applyLinkedInEvidenceToATSResult(finalResult, linkedinEvidence);
        finalResult.externalEvidenceComplete = true;
        setStage("Finalizing report", "Preparing your final results...");
        window.latestATSResult = finalResult;
        await nextFrame();
        if (typeof window.renderGoResumeReport === "function") { window.renderGoResumeReport(finalResult); updateGitHubBadge(); }
        if (typeof window.renderLinkedInEvidenceReport === "function") window.renderLinkedInEvidenceReport();
        window.dispatchEvent(new Event("goResumeExternalAnalysisReady"));
        return finalResult;
    };
    window.waitForGitHubAnalyzer = loadAnalyzer;
})();
