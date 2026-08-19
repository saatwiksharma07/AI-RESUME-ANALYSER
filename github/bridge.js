// ============================================
// GO RESUME — GITHUB + LINKEDIN ANALYSIS BRIDGE V7
// ============================================
// The analyzer must finish before the final result is published.
// ATS scoring stays independent from external profile evidence.
// Career Profile is finalized only after GitHub and LinkedIn evidence
// have both been applied.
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
            script.src = "../github/analyzer-v6.js?v=7";
            script.async = false;
            script.dataset.githubAnalyzer = "true";
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("GitHub analyzer could not be loaded."));
            document.head.appendChild(script);
        });

        return analyzerPromise;
    }

    function applyLinkedInEvidence(result) {
        if (typeof window.applyLinkedInEvidenceToATSResult === "function") {
            return window.applyLinkedInEvidenceToATSResult(result, window.linkedinEvidence || null);
        }
        return result;
    }

    window.calculateFullATSScoreAsync = async function (resume) {
        const candidate = resume || {};
        setStage("Preparing analysis", "Calculating the resume scores first...");

        if (typeof window.calculateFullATSScore !== "function") {
            throw new Error("ATS scoring engine is not loaded.");
        }

        // This calculates the ATS document score. It does not publish the report.
        let resumeResult = window.calculateFullATSScore(candidate);
        setStage("Checking GitHub", "Reading the public profile and repositories...");

        try {
            await loadAnalyzer();

            if (typeof window.analyzeGitHubProfile !== "function" || typeof window.applyGitHubAnalysisToATSResult !== "function") {
                throw new Error("GitHub analyzer API is unavailable.");
            }

            const githubAnalysis = await window.analyzeGitHubProfile(candidate.github || "", candidate);

            setStage("Verifying projects", "Comparing resume projects with GitHub evidence...");
            let finalResult = window.applyGitHubAnalysisToATSResult(resumeResult, githubAnalysis);

            // LinkedIn is intentionally conservative: a resume URL is NOT proof
            // that the LinkedIn profile was actually verified.
            setStage("Checking LinkedIn", "Verifying LinkedIn evidence before calculating the final career score...");
            finalResult = applyLinkedInEvidence(finalResult);

            setStage("Finalizing report", "All available evidence is complete. Preparing your final results...");
            window.latestATSResult = finalResult;
            return finalResult;
        } catch (error) {
            console.warn("External verification could not be completed:", error);

            // Even when GitHub is unavailable, LinkedIn must be evaluated separately
            // and remain 0/10 unless authenticated evidence exists.
            const fallback = applyLinkedInEvidence({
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
            });

            setStage("Finalizing report", "Verification is complete. Preparing your final results...");
            window.latestATSResult = fallback;
            return fallback;
        }
    };

    window.waitForGitHubAnalyzer = loadAnalyzer;
})();
