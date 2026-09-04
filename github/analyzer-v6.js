// GO RESUME — GitHub Analyzer V7 compatibility loader
// Keeps older page references working while using the new bidirectional engine.
(function () {
    let promise = null;
    function loadV7() {
        if (typeof window.analyzeGitHubProfileV7 === "function") return Promise.resolve();
        if (promise) return promise;
        promise = new Promise((resolve, reject) => {
            const existing = document.querySelector('script[data-github-analyzer-v7="true"]');
            if (existing) {
                if (typeof window.analyzeGitHubProfileV7 === "function") return resolve();
                existing.addEventListener("load", resolve, { once: true });
                existing.addEventListener("error", () => reject(new Error("GitHub V7 analyzer could not be loaded.")), { once: true });
                return;
            }
            const script = document.createElement("script");
            script.src = "../github/analyzer-v7.js?v=2";
            script.async = true;
            script.dataset.githubAnalyzerV7 = "true";
            script.onload = resolve;
            script.onerror = () => reject(new Error("GitHub V7 analyzer could not be loaded."));
            document.head.appendChild(script);
        });
        return promise;
    }
    window.analyzeGitHubProfile = async function (githubValue, resume) {
        await loadV7();
        return window.analyzeGitHubProfileV7(githubValue, resume || {});
    };
    window.applyGitHubAnalysisToATSResult = function (result, analysis) {
        const out = result || {};
        out.githubAnalysis = analysis || null;
        return out;
    };
    console.log("GO RESUME GitHub Analyzer V7 compatibility loader active.");
})();
