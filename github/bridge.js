// ============================================
// GitHub Analyzer Bridge V3
// ============================================
// Connects live GitHub evidence to the scoring engine.
// A GitHub API failure must never be treated as a zero score.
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
            console.log("GitHub analyzer V5 loaded through bridge.");
        };
        script.onerror = () => console.warn("GitHub analyzer could not be loaded.");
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
                    updatedResult.githubAnalysis = githubAnalysis;

                    if (githubAnalysis && githubAnalysis.available) {
                        updatedResult.careerProfileScore = updatedResult.total;
                        try { latestATSResult = updatedResult; } catch (_) {}

                        console.log("LIVE GITHUB ANALYSIS COMPLETE");
                        console.log("GitHub Score:", updatedResult.sections.github, "/ 15");
                        console.log("Career Profile Score:", updatedResult.total, "/ 100");
                        console.log("ATS Resume Score:", updatedResult.resumeScore ?? updatedResult.total, "/ 100");
                        console.log("GitHub Metrics:", githubAnalysis.metrics);
                        console.log("Project Matches:", githubAnalysis.projectMatches);
                    } else {
                        console.warn("LIVE GITHUB VERIFICATION UNAVAILABLE:", ...(githubAnalysis.feedback || ["Unknown GitHub error."]));
                        console.log("Resume score retained; GitHub points were NOT set to zero.");
                    }
                })
                .catch(error => console.warn("Live GitHub analysis failed:", error));

            return result;
        };

        scoringPatched = true;
        console.log("Live GitHub scoring bridge V3 connected.");
    }

    loadAnalyzer();

    const timer = setInterval(() => {
        patchScoring();
        if (scoringPatched) clearInterval(timer);
    }, 50);
})();
