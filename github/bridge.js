// ============================================
// GO RESUME — GITHUB + LINKEDIN ANALYSIS BRIDGE V10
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
                if (verified) {
                    badge.textContent = "● Verified from public GitHub";
                    badge.title = `Verified GitHub account: ${metrics.username}`;
                } else {
                    badge.textContent = "● GitHub could not be verified";
                    badge.title = "No valid public GitHub profile was verified for this analysis.";
                    badge.style.background = "rgba(251,191,36,.10)";
                    badge.style.borderColor = "rgba(251,191,36,.20)";
                }
            }

            if (!verified) {
                root.querySelectorAll(".gr-projects .gr-empty").forEach(node => {
                    if (/No resume projects could be confidently matched/i.test(node.textContent || "")) {
                        node.textContent = "Project verification was skipped because a valid public GitHub profile could not be verified.";
                    }
                });
            }
        };

        const observer = new MutationObserver(updateReportState);
        observer.observe(document.documentElement, { childList: true, subtree: true });
        document.addEventListener("goResumeReportRendered", updateReportState);
        window.addEventListener("load", updateReportState);
    }

    installGitHubReportGuard();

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
            script.src = "../github/analyzer-v6.js?v=10";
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

        let finalResult = window.calculateFullATSScore(candidate);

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
                    verified: false,
                    score: null,
                    maxScore: 15,
                    feedback: [error.message || "Live GitHub verification was unavailable."],
                    strengths: [],
                    metrics: {},
                    projectMatches: []
                }
            };
        }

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
        window.dispatchEvent(new Event("goResumeExternalAnalysisReady"));
        return finalResult;
    };

    window.waitForGitHubAnalyzer = loadAnalyzer;
})();
