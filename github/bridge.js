// ============================================
// GO RESUME — GITHUB ANALYSIS BRIDGE V6
// ============================================
// The analyzer must finish before the final result is published.
// ATS scoring stays independent from GitHub.
// Career Profile is finalized only after GitHub evidence is complete.
// ============================================

(function installGitHubAnalysisBridge() {
    let analyzerPromise = null;

    function setStage(stage, detail) {
        try {
            if (typeof window.goResumeAnalysisProgress === "function") {
                window.goResumeAnalysisProgress(stage, detail);
            }
        } catch (_) {}
    }

    function loadAnalyzer() {
        if (typeof window.analyzeGitHubProfile === "function" && typeof window.applyGitHubAnalysisToATSResult === "function") {
            return Promise.resolve();
        }

        if (analyzerPromise) return analyzerPromise;

        analyzerPromise = new Promise((resolve, reject) => {
            const existing = document.querySelector('script[data-github-analyzer="true"]');
            if (existing) {
                if (typeof window.analyzeGitHubProfile === "function") {
                    resolve();
                    return;
                }
                existing.addEventListener("load", () => resolve(), { once: true });
                existing.addEventListener("error", () => reject(new Error("GitHub analyzer could not be loaded.")), { once: true });
                return;
            }

            const script = document.createElement("script");
            script.src = "../github/analyzer-v6.js";
            script.async = false;
            script.dataset.githubAnalyzer = "true";
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("GitHub analyzer could not be loaded."));
            document.head.appendChild(script);
        });

        return analyzerPromise;
    }

    // This is the ONLY entry point used by the analysis workflow.
    // It deliberately returns only after the GitHub analyzer has finished.
    window.calculateFullATSScoreAsync = async function (resume) {
        const candidate = resume || {};
        setStage("Preparing analysis", "Calculating the resume scores first...");

        if (typeof window.calculateFullATSScore !== "function") {
            throw new Error("ATS scoring engine is not loaded.");
        }

        const resumeResult = window.calculateFullATSScore(candidate);

        setStage("Checking GitHub", "Reading the public profile and repositories...");

        try {
            await loadAnalyzer();

            if (typeof window.analyzeGitHubProfile !== "function" || typeof window.applyGitHubAnalysisToATSResult !== "function") {
                throw new Error("GitHub analyzer API is unavailable.");
            }

            const githubUrl = candidate.github || "";
            const githubAnalysis = await window.analyzeGitHubProfile(githubUrl, candidate);

            setStage("Verifying projects", "Comparing resume projects with GitHub evidence...");

            // applyGitHubAnalysisToATSResult is synchronous because all network work
            // has already completed above. Nothing is published until this finishes.
            const finalResult = window.applyGitHubAnalysisToATSResult(resumeResult, githubAnalysis);

            setStage("Finalizing report", "Combining ATS, career and GitHub evidence...");

            // Publish exactly once — after every asynchronous dependency is complete.
            window.latestATSResult = finalResult;

            return finalResult;
        } catch (error) {
            console.warn("GitHub verification unavailable. Finalizing without live GitHub evidence.", error);

            setStage("Finalizing report", "GitHub verification was unavailable, so the resume result is being finalized.");

            const fallback = {
                ...resumeResult,
                githubAnalysis: {
                    available: false,
                    score: null,
                    maxScore: 15,
                    feedback: [error.message || "Live GitHub verification was unavailable."],
                    strengths: [],
                    metrics: {},
                    projectMatches: []
                }
            };

            window.latestATSResult = fallback;
            return fallback;
        }
    };

    // Backward-compatible helper for other code that wants to know whether
    // the analyzer is ready. It does not start scoring by itself.
    window.waitForGitHubAnalyzer = loadAnalyzer;
})();
