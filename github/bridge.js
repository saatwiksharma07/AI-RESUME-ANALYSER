// ============================================
// GO RESUME — GITHUB + LINKEDIN ANALYSIS BRIDGE V9
// ============================================
// The final report is published only after all requested external evidence
// checks have completed. GitHub and LinkedIn are independent: failure of one
// verification must never prevent the other from running.
// ============================================

(function installExternalAnalysisBridge() {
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
            script.src = "../github/analyzer-v6.js?v=9";
            script.async = false;
            script.dataset.githubAnalyzer = "true";
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("GitHub analyzer could not be loaded."));
            document.head.appendChild(script);
        });

        return analyzerPromise;
    }

    function getLinkedInFallback(message) {
        return {
            available: false,
            verified: false,
            score: 0,
            maxScore: 10,
            status: "Not verified",
            feedback: [message || "Connect LinkedIn to verify your professional identity and calculate this score."],
            strengths: [],
            checks: []
        };
    }

    async function getLinkedInEvidence(candidate) {
        if (typeof window.fetchLinkedInEvidence !== "function") {
            return getLinkedInFallback("LinkedIn evidence engine is unavailable.");
        }

        try {
            return await window.fetchLinkedInEvidence(candidate);
        } catch (error) {
            console.warn("LinkedIn verification could not be completed:", error);
            return getLinkedInFallback(error.message || "LinkedIn verification was unavailable.");
        }
    }

    window.calculateFullATSScoreAsync = async function (resume) {
        const candidate = resume || {};
        setStage("Preparing analysis", "Calculating the resume scores first...");

        if (typeof window.calculateFullATSScore !== "function") {
            throw new Error("ATS scoring engine is not loaded.");
        }

        // ATS is calculated first, but nothing is published yet.
        let finalResult = window.calculateFullATSScore(candidate);

        // --------------------------------------------------
        // GitHub verification — isolated from LinkedIn.
        // A GitHub failure must not stop LinkedIn verification.
        // --------------------------------------------------
        try {
            setStage("Checking GitHub", "Reading the public profile and repositories...");
            await loadAnalyzer();

            if (typeof window.analyzeGitHubProfile !== "function" || typeof window.applyGitHubAnalysisToATSResult !== "function") {
                throw new Error("GitHub analyzer API is unavailable.");
            }

            const githubAnalysis = await window.analyzeGitHubProfile(candidate.github || "", candidate);

            setStage("Verifying projects", "Comparing resume projects with GitHub evidence...");
            finalResult = window.applyGitHubAnalysisToATSResult(finalResult, githubAnalysis);
        } catch (error) {
            console.warn("GitHub verification could not be completed:", error);
            finalResult = {
                ...finalResult,
                githubAnalysis: finalResult.githubAnalysis || {
                    available: false,
                    score: null,
                    maxScore: 15,
                    feedback: [error.message || "Live GitHub verification was unavailable."],
                    strengths: [],
                    metrics: {},
                    projectMatches: []
                }
            };
        }

        // --------------------------------------------------
        // LinkedIn verification — always runs independently.
        // --------------------------------------------------
        setStage("Checking LinkedIn", "Verifying your authenticated LinkedIn identity...");
        const linkedinEvidence = await getLinkedInEvidence(candidate);
        window.linkedinEvidence = linkedinEvidence;

        if (typeof window.applyLinkedInEvidenceToATSResult === "function") {
            finalResult = window.applyLinkedInEvidenceToATSResult(finalResult, linkedinEvidence);
        } else {
            console.warn("LinkedIn evidence could not be applied because the scoring API is unavailable.");
        }

        setStage("Finalizing report", "GitHub and LinkedIn checks are complete. Preparing the final report...");
        window.latestATSResult = finalResult;
        return finalResult;
    };

    window.waitForGitHubAnalyzer = loadAnalyzer;
})();
