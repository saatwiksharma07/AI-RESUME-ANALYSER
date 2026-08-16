// ============================================
// GitHub Analyzer Bridge
// ============================================
// Loads the live analyzer and connects it to the
// existing synchronous ATS pipeline without forcing
// the resume parser itself to become asynchronous.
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

        script.src = "../github/analyzer.js";
        script.async = false;
        script.dataset.githubAnalyzer = "true";

        script.onload = () => {
            analyzerLoaded = true;
            console.log("GitHub analyzer loaded.");
        };

        script.onerror = () => {
            console.warn("GitHub analyzer could not be loaded.");
        };

        document.head.appendChild(script);
    }

    function patchScoring() {

        if (scoringPatched) return;

        if (typeof calculateFullATSScore !== "function") {
            return;
        }

        if (typeof analyzeGitHubProfile !== "function") {
            return;
        }

        if (typeof applyGitHubAnalysisToATSResult !== "function") {
            return;
        }

        const originalCalculateFullATSScore =
            calculateFullATSScore;

        window.calculateFullATSScore = function (resume) {

            const result =
                originalCalculateFullATSScore(resume);

            // Keep the first score immediately available.
            // Then replace only the GitHub portion once
            // live public GitHub data has been retrieved.
            analyzeGitHubProfile(
                resume && resume.github,
                resume || {}
            )
                .then(githubAnalysis => {

                    const updatedResult =
                        applyGitHubAnalysisToATSResult(
                            result,
                            githubAnalysis
                        );

                    // latestATSResult is declared by script.js.
                    // It is a global lexical binding shared by
                    // classic scripts on this page.
                    try {
                        latestATSResult = updatedResult;
                    } catch (error) {
                        // Ignore if the app state is unavailable.
                    }

                    console.log("=================================");
                    console.log("LIVE GITHUB ANALYSIS COMPLETE");
                    console.log("GitHub Score :", updatedResult.sections.github, "/ 15");
                    console.log("Overall Score:", updatedResult.total, "/ 100");
                    console.log("GitHub Metrics:", githubAnalysis.metrics);
                    console.log("GitHub Feedback:", githubAnalysis.feedback);
                    console.log("=================================");

                })
                .catch(error => {
                    console.warn(
                        "Live GitHub analysis failed:",
                        error
                    );
                });

            return result;
        };

        scoringPatched = true;

        console.log("Live GitHub scoring connected to ATS engine.");
    }

    loadAnalyzer();

    // scoring.js is loaded after ats.js, so wait for it.
    const timer = setInterval(() => {

        patchScoring();

        if (scoringPatched) {
            clearInterval(timer);
        }

    }, 50);

})();
