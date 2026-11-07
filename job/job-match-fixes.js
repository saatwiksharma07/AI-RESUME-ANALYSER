// GO RESUME — Job Match normalization layer
// Corrects canonical technology priorities when a JD uses aliases such as
// Google Cloud -> GCP, RESTful APIs -> REST API, ML -> Machine Learning.
(function () {
    "use strict";

    const ALIASES = {
        "gcp": ["gcp", "google cloud", "google cloud platform"],
        "rest api": ["rest api", "rest apis", "restful api", "restful apis", "rest api's"],
        "machine learning": ["machine learning", "machine-learning", "ml"],
        "node.js": ["node.js", "nodejs", "node js"],
        "next.js": ["next.js", "nextjs", "next js"],
        "scikit-learn": ["scikit-learn", "scikit learn"],
        "postgresql": ["postgresql", "postgres"],
        "mongodb": ["mongodb", "mongo db"],
        "kubernetes": ["kubernetes", "k8s"],
        "aws": ["aws", "amazon web services"],
        "azure": ["azure", "microsoft azure"]
    };

    function aliases(name) { return ALIASES[name] || [name]; }
    function has(text, name) {
        const source = String(text || "").toLowerCase();
        return aliases(name).some(alias => {
            const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            return new RegExp("(^|[^a-z0-9])" + escaped + "([^a-z0-9]|$)", "i").test(source);
        });
    }

    function classify(jobText, name) {
        const lines = String(jobText || "").split(/\r?\n/).map(x => x.trim()).filter(Boolean);
        let section = "neutral";
        const required = [], preferred = [];
        for (const line of lines) {
            const clean = line.replace(/^[-*•\d.)\s]+/, "").trim();
            if (/^(required|required qualifications|required skills|must have|minimum qualifications|requirements?)\b/i.test(clean)) { section = "required"; continue; }
            if (/^(preferred|preferred qualifications|nice to have|bonus|plus)\b/i.test(clean)) { section = "preferred"; continue; }
            if (/^(responsibilities|what you.?ll do|what you will do|about the role|description|education|what we offer)\b/i.test(clean)) { section = "neutral"; continue; }
            if (section === "required") required.push(line);
            else if (section === "preferred") preferred.push(line);
        }
        const requiredHit = required.some(line => has(line, name));
        const preferredHit = preferred.some(line => has(line, name));
        return requiredHit ? "required" : preferredHit ? "preferred" : null;
    }

    function normalizeResult() {
        const result = window.latestJobMatchResult;
        const input = document.getElementById("jobDescriptionInput");
        if (!result || !input || !Array.isArray(result.technologies)) return false;

        let changed = false;
        result.technologies.forEach(item => {
            const parsed = window.goResumeJobRequirements?.parse?.(input.value);
            const corrected = parsed ? (parsed.required.includes(item.name) ? "required" : parsed.preferred.includes(item.name) ? "preferred" : "neutral") : classify(input.value, item.name);
            if (corrected && item.priority !== corrected) {
                item.priority = corrected;
                changed = true;
            }
        });
        if (!changed) return false;

        const required = result.technologies.filter(x => x.priority === "required");
        const preferred = result.technologies.filter(x => x.priority === "preferred");
        const neutral = result.technologies.filter(x => x.priority === "neutral");
        result.counts.requiredTechnologies = required.length;
        result.counts.preferredTechnologies = preferred.length;
        result.counts.neutralTechnologies = neutral.length;

        const panel = document.getElementById("jobMatchResult");
        if (!panel) return true;
        const rows = panel.querySelectorAll(".job-match-row");
        result.technologies.forEach((item, index) => {
            const row = rows[index];
            if (!row) return;
            const small = row.querySelector("small");
            if (small) small.textContent = item.priority === "required" ? "Required" : item.priority === "preferred" ? "Preferred" : "Other detected";
        });
        const summary = panel.querySelector(".job-match-summary");
        if (summary) {
            const spans = summary.querySelectorAll("span");
            if (spans[0]) spans[0].textContent = `${required.length} required`;
            if (spans[1]) spans[1].textContent = `${preferred.length} preferred`;
        }
        return true;
    }

    function install() {
        const button = document.getElementById("jobMatchBtn");
        if (button && button.dataset.aliasFixBound !== "true") {
            button.dataset.aliasFixBound = "true";
            button.addEventListener("click", () => setTimeout(normalizeResult, 0));
        }
        const panel = document.getElementById("jobMatchResult");
        if (panel && !panel.dataset.aliasObserver) {
            panel.dataset.aliasObserver = "true";
            new MutationObserver(() => normalizeResult()).observe(panel, { childList: true, subtree: true });
        }
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", install);
    else install();
    setTimeout(install, 500);
    setTimeout(install, 1500);
})();
