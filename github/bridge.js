// ============================================
// GO RESUME — GITHUB + LINKEDIN ANALYSIS BRIDGE V11
// ============================================
// External checks are independent and run in parallel. Slow services are
// bounded by a timeout so one verification never freezes the whole analysis.
// ============================================

(function installExternalAnalysisBridge() {
    let analyzerPromise = null;

    function setStage(stage, detail) {
        try {
            if (typeof window.goResumeAnalysisProgress === "function") window.goResumeAnalysisProgress(stage, detail);
        } catch (_) {}
    }

    function withTimeout(promise, ms, label) {
        return Promise.race([
            Promise.resolve(promise),
            new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} took too long and was skipped for this run.`)), ms))
        ]);
    }

    function installGitHubReportGuard() {
        if (window.__goResumeGitHubReportGuardInstalled) return;
        window.__goResumeGitHubReportGuardInstalled = true;
        const updateReportState = () => {
            const root = document.getElementById("goResumeAnalysisReport");
            if (!root) return;
            const github = window.latestATSResult && window.latestATSResult.githubAnalysis;
            const metrics = github && github.metrics || {};
            const verified = Boolean(github && github.available && github.verified !== false && metrics.username);
            const badge = root.querySelector(".gr-live-badge");
            if (badge) {
                badge.textContent = verified ? "● Verified from public GitHub" : "● GitHub could not be verified";
                badge.title = verified ? `Verified GitHub account: ${metrics.username}` : "No valid public GitHub profile was verified for this analysis.";
                if (!verified) {
                    badge.style.background = "rgba(251,191,36,.10)";
                    badge.style.borderColor = "rgba(251,191,36,.20)";
                }
            }
        };
        new MutationObserver(updateReportState).observe(document.documentElement, { childList: true, subtree: true });
        document.addEventListener("goResumeReportRendered", updateReportState);
    }

    installGitHubReportGuard();

    function loadAnalyzer() {
        if (typeof window.analyzeGitHubProfile === "function" && typeof window.applyGitHubAnalysisToATSResult === "function") return Promise.resolve();
        if (analyzerPromise) return analyzerPromise;
        analyzerPromise = new Promise((resolve, reject) => {
            const existing = document.querySelector('script[data-github-analyzer="true"]');
            if (existing) {
                if (typeof window.analyzeGitHubProfile === "function") return resolve();
                existing.addEventListener("load", resolve, { once: true });
                existing.addEventListener("error", () => reject(new Error("GitHub analyzer could not be loaded.")), { once: true });
                return;
            }
            const script = document.createElement("script");
            script.src = "../github/analyzer-v6.js?v=11";
            script.async = true;
            script.dataset.githubAnalyzer = "true";
            script.onload = resolve;
            script.onerror = () => reject(new Error("GitHub analyzer could not be loaded."));
            document.head.appendChild(script);
        });
        return analyzerPromise;
    }

    function getLinkedInFallback(message) {
        return { available: false, verified: false, score: 0, maxScore: 10, status: "Not verified", feedback: [message || "Connect LinkedIn to verify your professional identity and calculate this score."], strengths: [], checks: [] };
    }

    async function getLinkedInEvidence(candidate) {
        if (typeof window.fetchLinkedInEvidence !== "function") return getLinkedInFallback("LinkedIn evidence engine is unavailable.");
        try { return await withTimeout(window.fetchLinkedInEvidence(candidate), 3000, "LinkedIn verification"); }
        catch (error) { return getLinkedInFallback(error.message || "LinkedIn verification was unavailable."); }
    }

    async function getGitHubAnalysis(candidate) {
        try {
            await withTimeout(loadAnalyzer(), 3000, "GitHub analyzer loading");
            if (typeof window.analyzeGitHubProfile !== "function" || typeof window.applyGitHubAnalysisToATSResult !== "function") throw new Error("GitHub analyzer API is unavailable.");
            const analysis = await withTimeout(window.analyzeGitHubProfile(candidate.github || "", candidate), 6500, "GitHub verification");
            return { analysis, error: null };
        } catch (error) {
            return { analysis: null, error };
        }
    }

    window.calculateFullATSScoreAsync = async function(resume) {
        const candidate = resume || {};
        setStage("Preparing analysis", "Calculating the resume scores...");
        if (typeof window.calculateFullATSScore !== "function") throw new Error("ATS scoring engine is not loaded.");

        let finalResult = window.calculateFullATSScore(candidate);
        setStage("Checking GitHub", "Checking GitHub and LinkedIn at the same time...");

        const [githubResult, linkedinEvidence] = await Promise.all([
            getGitHubAnalysis(candidate),
            getLinkedInEvidence(candidate)
        ]);

        if (githubResult.analysis) {
            setStage("Verifying projects", "Matching resume projects with public GitHub evidence...");
            finalResult = window.applyGitHubAnalysisToATSResult(finalResult, githubResult.analysis);
        } else {
            finalResult.githubAnalysis = finalResult.githubAnalysis || {
                available: false, verified: false, score: null, maxScore: 15,
                feedback: [githubResult.error?.message || "Live GitHub verification was unavailable."],
                strengths: [], metrics: {}, projectMatches: []
            };
        }

        window.linkedinEvidence = linkedinEvidence;
        if (typeof window.applyLinkedInEvidenceToATSResult === "function") finalResult = window.applyLinkedInEvidenceToATSResult(finalResult, linkedinEvidence);

        setStage("Finalizing report", "Preparing your final results...");
        window.latestATSResult = finalResult;
        if (typeof window.renderGoResumeReport === "function") window.renderGoResumeReport(finalResult);
        window.dispatchEvent(new Event("goResumeExternalAnalysisReady"));
        return finalResult;
    };

    window.waitForGitHubAnalyzer = loadAnalyzer;
})();
