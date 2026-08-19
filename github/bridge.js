// ============================================
// GitHub Analyzer Bridge V5
// ============================================
// GitHub evidence belongs to Career Profile only.
// ATS Resume Score must never include GitHub points.
// ============================================

(function installGitHubAnalyzerBridge() {
    let analyzerLoaded = false;
    let scoringPatched = false;

    function loadAnalyzer() {
        if (analyzerLoaded || document.querySelector('script[data-github-analyzer="true"]')) {
            analyzerLoaded = true;
            return;
        }

        const script = document.createElement("script");
        script.src = "../github/analyzer-v6.js";
        script.async = false;
        script.dataset.githubAnalyzer = "true";
        script.onload = () => {
            analyzerLoaded = true;
            console.log("GitHub analyzer V6 loaded through bridge.");
        };
        script.onerror = () => console.warn("GitHub analyzer V6 could not be loaded.");
        document.head.appendChild(script);
    }

    function patchScoring() {
        if (scoringPatched) return;
        if (typeof calculateFullATSScore !== "function") return;
        if (typeof analyzeGitHubProfile !== "function") return;
        if (typeof applyGitHubAnalysisToATSResult !== "function") return;

        const originalCalculateFullATSScore = calculateFullATSScore;

        window.calculateFullATSScore = function (resume) {
            const result = originalCalculateFullATSScore(resume);

            analyzeGitHubProfile(resume && resume.github, resume || {})
                .then(githubAnalysis => {
                    const updatedResult = applyGitHubAnalysisToATSResult(result, githubAnalysis);

                    try { latestATSResult = updatedResult; } catch (_) {}

                    if (githubAnalysis && githubAnalysis.available) {
                        console.log("LIVE GITHUB ANALYSIS COMPLETE");
                        console.log("GitHub Score:", updatedResult.githubScore, "/ 15");
                        console.log("Career Profile Score:", updatedResult.careerProfileScore, "/ 100");
                        console.log("ATS Resume Score:", updatedResult.resumeScore, "/ 100");
                        console.log("GitHub Metrics:", githubAnalysis.metrics);
                        console.log("Project Matches:", githubAnalysis.projectMatches);
                    } else {
                        console.warn(
                            "LIVE GITHUB VERIFICATION UNAVAILABLE:",
                            ...(githubAnalysis && githubAnalysis.feedback || ["Unknown GitHub error."])
                        );
                    }
                })
                .catch(error => console.warn("Live GitHub analysis failed:", error));

            return result;
        };

        scoringPatched = true;
        console.log("Live GitHub scoring bridge V5 connected.");
    }

    loadAnalyzer();

    const timer = setInterval(() => {
        patchScoring();
        if (scoringPatched) clearInterval(timer);
    }, 50);
})();
