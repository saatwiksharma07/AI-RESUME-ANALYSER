// ============================================
// GitHub Analyzer Bridge V2
// ============================================
// Connects live GitHub evidence to the scoring engine.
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
        script.src = "../github/analyzer-v4.js";
        script.async = false;
        script.dataset.githubAnalyzer = "true";

        script.onload = () => {
            analyzerLoaded = true;
            console.log("GitHub analyzer V4 loaded.");
        };

        script.onerror = () => {
            console.warn("GitHub analyzer V4 could not be loaded.");
        };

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

                    // Preserve the complete live analysis for the report UI.
                    updatedResult.githubAnalysis = githubAnalysis;
                    updatedResult.careerProfileResult = updatedResult;
                    updatedResult.careerProfileScore = updatedResult.total;

                    try {
                        latestATSResult = updatedResult;
                    } catch (_) {}

                    console.log("=================================");
                    console.log("LIVE GITHUB ANALYSIS COMPLETE");
                    console.log("GitHub Score :", updatedResult.sections.github, "/ 15");
                    console.log("Career Profile Score:", updatedResult.total, "/ 100");
                    console.log("ATS Resume Score:", updatedResult.resumeScore, "/ 100");
                    console.log("GitHub Metrics:", githubAnalysis.metrics);
                    console.log("GitHub Feedback:", githubAnalysis.feedback);
                    console.log("Project Matches:", githubAnalysis.projectMatches);
                    console.log("=================================");
                })
                .catch(error => {
                    console.warn("Live GitHub analysis failed:", error);
                });

            return result;
        };

        scoringPatched = true;
        console.log("Live GitHub scoring V4 connected to ATS engine.");
    }

    loadAnalyzer();

    const timer = setInterval(() => {
        patchScoring();
        if (scoringPatched) clearInterval(timer);
    }, 50);

})();
