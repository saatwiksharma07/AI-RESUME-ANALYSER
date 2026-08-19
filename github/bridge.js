// ============================================
// GitHub Analyzer Bridge V4
// ============================================
// Connects live GitHub evidence to the scoring engine.
// GitHub points belong to the Career Profile score,
// not the ATS Resume score.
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
                    if (!githubAnalysis || !githubAnalysis.available) {
                        result.githubAnalysis = githubAnalysis;
                        try { latestATSResult = result; } catch (_) {}
                        console.warn(
                            "LIVE GITHUB VERIFICATION UNAVAILABLE:",
                            ...(githubAnalysis && githubAnalysis.feedback || ["Unknown GitHub error."])
                        );
                        return;
                    }

                    const liveGithubScore = Math.max(
                        0,
                        Math.min(15, Number(githubAnalysis.score || 0))
                    );

                    // Preserve the ATS Resume Score exactly as calculated
                    // from resume-document quality.
                    result.githubAnalysis = githubAnalysis;
                    result.githubVerificationAvailable = true;
                    result.githubScore = liveGithubScore;

                    // Keep ATS sections clean: GitHub is not an ATS section.
                    if (result.sections && Object.prototype.hasOwnProperty.call(result.sections, "github")) {
                        delete result.sections.github;
                    }

                    // Recalculate only the Career Profile score with live GitHub evidence.
                    const careerSections = {
                        ...(result.careerSections || {}),
                        github: liveGithubScore
                    };

                    const careerTotal = Object.values(careerSections)
                        .reduce((sum, value) => sum + (Number(value) || 0), 0);

                    result.careerSections = careerSections;
                    result.careerProfileScore = Math.max(0, Math.min(100, Math.round(careerTotal)));
                    result.careerScore = result.careerProfileScore;

                    // ATS result remains the resume score.
                    result.resumeScore = result.total;
                    result.atsResumeScore = result.total;

                    result.feedback = [
                        ...(result.feedback || []),
                        ...(githubAnalysis.feedback || []).slice(0, 5)
                    ].filter((item, index, array) => array.indexOf(item) === index);

                    try { latestATSResult = result; } catch (_) {}

                    console.log("LIVE GITHUB ANALYSIS COMPLETE");
                    console.log("GitHub Score:", liveGithubScore, "/ 15");
                    console.log("Career Profile Score:", result.careerProfileScore, "/ 100");
                    console.log("ATS Resume Score:", result.resumeScore, "/ 100");
                    console.log("GitHub Metrics:", githubAnalysis.metrics);
                    console.log("Project Matches:", githubAnalysis.projectMatches);
                })
                .catch(error => console.warn("Live GitHub analysis failed:", error));

            return result;
        };

        scoringPatched = true;
        console.log("Live GitHub scoring bridge V4 connected.");
    }

    loadAnalyzer();

    const timer = setInterval(() => {
        patchScoring();
        if (scoringPatched) clearInterval(timer);
    }, 50);
})();
