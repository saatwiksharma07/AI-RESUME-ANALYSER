// ============================================
// GO RESUME — ANALYSIS INSIGHTS V1
// ============================================
// Turns the existing ATS score into an actionable
// resume report without requiring an AI/API call.
//
// Responsibilities:
// - enrich the ATS result with strengths and priorities
// - expose a stable analysis event
// - render a detailed result panel after analysis
// ============================================

(function () {
    "use strict";

    const LABELS = {
        contact: "Contact Information",
        structure: "Resume Structure",
        summary: "Professional Summary",
        skills: "Skills",
        experience: "Experience",
        projects: "Projects",
        achievements: "Achievements",
        education: "Education",
        certifications: "Certifications"
    };

    const ICONS = {
        contact: "👤",
        structure: "🧩",
        summary: "📝",
        skills: "🛠️",
        experience: "💼",
        projects: "🚀",
        achievements: "🏆",
        education: "🎓",
        certifications: "📜"
    };

    const PRIORITY_ORDER = [
        "experience",
        "skills",
        "projects",
        "summary",
        "structure",
        "contact",
        "achievements",
        "education",
        "certifications"
    ];

    function clamp(value, max) {
        return Math.max(0, Math.min(max, Math.round(Number(value) || 0)));
    }

    function escapeHTML(value) {
        return String(value == null ? "" : value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function unique(items) {
        return [...new Set((items || []).filter(Boolean))];
    }

    function sectionDetails(result) {
        const sections = result.sections || {};
        const max = result.sectionMax || {};

        return Object.keys(max).map(key => {
            const score = clamp(sections[key], max[key]);
            const percentage = max[key] ? Math.round((score / max[key]) * 100) : 0;
            return {
                key,
                label: LABELS[key] || key,
                icon: ICONS[key] || "•",
                score,
                maxScore: max[key],
                percentage,
                level: percentage >= 85 ? "strong" : percentage >= 65 ? "medium" : "weak"
            };
        });
    }

    function enrichResult(result, resume) {
        const details = sectionDetails(result);
        const sorted = [...details].sort((a, b) => a.percentage - b.percentage);
        const strengths = [...details]
            .filter(item => item.percentage >= 80)
            .sort((a, b) => b.percentage - a.percentage)
            .slice(0, 4);

        const priorities = [];
        const feedback = result.feedback || [];

        sorted.forEach(section => {
            if (section.percentage < 70) {
                const matching = feedback.find(message => {
                    const lower = String(message).toLowerCase();
                    return lower.includes(section.label.toLowerCase().split(" ")[0]) ||
                        (section.key === "experience" && lower.includes("experience")) ||
                        (section.key === "projects" && lower.includes("project")) ||
                        (section.key === "skills" && lower.includes("skill"));
                });

                priorities.push({
                    section: section.key,
                    label: section.label,
                    score: section.score,
                    maxScore: section.maxScore,
                    message: matching || defaultRecommendation(section.key)
                });
            }
        });

        feedback.forEach(message => {
            if (!priorities.some(item => item.message === message)) {
                priorities.push({
                    section: "general",
                    label: "General Improvement",
                    score: null,
                    maxScore: null,
                    message
                });
            }
        });

        const orderedPriorities = priorities.sort((a, b) => {
            const ai = PRIORITY_ORDER.indexOf(a.section);
            const bi = PRIORITY_ORDER.indexOf(b.section);
            return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
        }).slice(0, 8);

        const missing = [];
        const r = resume || {};
        if (!r.summary) missing.push("Professional Summary");
        if (!Array.isArray(r.skills) || !r.skills.length) missing.push("Skills");
        if (!Array.isArray(r.experience) || !r.experience.length) missing.push("Experience");
        if (!Array.isArray(r.projects) || !r.projects.length) missing.push("Projects");
        if (!Array.isArray(r.education) || !r.education.length) missing.push("Education");
        if (!r.linkedin) missing.push("LinkedIn");
        if (!r.github) missing.push("GitHub");

        const actionPlan = orderedPriorities.slice(0, 5).map((item, index) => ({
            rank: index + 1,
            title: item.label,
            action: item.message
        }));

        return {
            ...result,
            sectionDetails: details,
            strengths,
            priorities: orderedPriorities,
            actionPlan,
            missingSections: unique(missing),
            scoreInterpretation: result.total >= 90
                ? "Your resume is highly competitive from an ATS-readability perspective. Focus on role-specific tailoring and evidence."
                : result.total >= 80
                    ? "Your resume has a strong foundation. Fix the highest-impact gaps before applying."
                    : result.total >= 70
                        ? "Your resume is usable, but several improvements could materially strengthen ATS performance."
                        : "Your resume needs focused improvements before it is ready for competitive applications."
        };
    }

    function defaultRecommendation(section) {
        const recommendations = {
            contact: "Complete your contact details and make professional profile links easy to find.",
            structure: "Use clear standard section headings and keep the resume easy for parsers to navigate.",
            summary: "Add a concise, role-focused summary that communicates your strongest technical value.",
            skills: "Prioritize relevant skills and demonstrate them through projects or experience.",
            experience: "Rewrite bullets around action + technology + measurable outcome.",
            projects: "Add technologies, contribution, technical depth, and measurable outcomes to projects.",
            achievements: "Add meaningful awards, rankings, competitions, leadership, or measurable accomplishments.",
            education: "Include your degree, institution, and relevant academic details.",
            certifications: "Add relevant certifications when they strengthen your target role."
        };
        return recommendations[section] || "Review this section and improve the weakest content first.";
    }

    function injectStyles() {
        if (document.getElementById("goResumeInsightsStyles")) return;

        const style = document.createElement("style");
        style.id = "goResumeInsightsStyles";
        style.textContent = `
            .go-analysis-result{width:min(1100px,calc(100% - 32px));margin:34px auto 70px;padding:28px;border-radius:24px;background:#fff;box-shadow:0 18px 55px rgba(15,23,42,.10);border:1px solid rgba(15,23,42,.07);font-family:Poppins,system-ui,sans-serif;color:#172033}
            .go-analysis-head{display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:24px}
            .go-analysis-kicker{font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;opacity:.58;margin-bottom:5px}
            .go-analysis-head h2{margin:0;font-size:28px}
            .go-score-pill{min-width:110px;text-align:center;border-radius:18px;padding:13px 16px;background:#f1f5f9}
            .go-score-pill strong{display:block;font-size:30px;line-height:1}
            .go-score-pill span{font-size:12px;opacity:.65}
            .go-analysis-summary{display:grid;grid-template-columns:1.1fr 1fr;gap:18px;margin-bottom:24px}
            .go-summary-card{padding:20px;border-radius:18px;background:#f8fafc}
            .go-summary-card h3{margin:0 0 12px;font-size:16px}
            .go-summary-card p{margin:0;font-size:13px;line-height:1.7;opacity:.78}
            .go-strength-list,.go-priority-list{margin:0;padding:0;list-style:none;display:grid;gap:9px}
            .go-strength-list li{font-size:13px;padding:9px 11px;border-radius:10px;background:#fff}
            .go-section-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:22px 0}
            .go-section-card{padding:15px;border:1px solid #e8edf3;border-radius:15px;background:#fff}
            .go-section-top{display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:600}
            .go-section-icon{margin-right:6px}
            .go-section-score{white-space:nowrap}
            .go-bar{height:7px;margin-top:11px;background:#edf1f5;border-radius:99px;overflow:hidden}
            .go-bar i{display:block;height:100%;border-radius:99px;background:currentColor}
            .go-section-card.strong{color:#16845b}.go-section-card.medium{color:#b7791f}.go-section-card.weak{color:#c44747}
            .go-priority-wrap{margin-top:24px}
            .go-priority-wrap h3{margin:0 0 12px;font-size:18px;color:#172033}
            .go-priority-list li{display:flex;gap:12px;padding:13px 14px;border-radius:13px;background:#f8fafc;color:#172033;font-size:13px;line-height:1.55}
            .go-priority-num{width:25px;height:25px;display:grid;place-items:center;border-radius:50%;background:#172033;color:#fff;font-size:11px;font-weight:700;flex:none}
            .go-missing{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
            .go-missing span{font-size:11px;padding:6px 9px;border-radius:999px;background:#fff1f1;color:#a83232}
            .go-analysis-note{margin-top:20px;font-size:11px;opacity:.55}
            @media(max-width:800px){.go-analysis-summary,.go-section-grid{grid-template-columns:1fr}.go-analysis-head{align-items:flex-start;flex-direction:column}.go-score-pill{width:100%}}
        `;
        document.head.appendChild(style);
    }

    function render(result) {
        injectStyles();

        const old = document.getElementById("goAnalysisResult");
        if (old) old.remove();

        const anchor = document.querySelector("#upload") || document.querySelector(".upload-section");
        if (!anchor) return;

        const details = result.sectionDetails || [];
        const strengths = result.strengths || [];
        const priorities = result.priorities || [];
        const missing = result.missingSections || [];

        const sectionHTML = details.map(item => `
            <div class="go-section-card ${escapeHTML(item.level)}">
                <div class="go-section-top">
                    <span><span class="go-section-icon">${item.icon}</span>${escapeHTML(item.label)}</span>
                    <span class="go-section-score">${item.score}/${item.maxScore}</span>
                </div>
                <div class="go-bar"><i style="width:${item.percentage}%"></i></div>
            </div>
        `).join("");

        const strengthHTML = strengths.length
            ? strengths.map(item => `<li>${item.icon} ${escapeHTML(item.label)} — ${item.percentage}%</li>`).join("")
            : `<li>Keep improving the sections with the lowest scores.</li>`;

        const priorityHTML = priorities.slice(0, 6).map((item, index) => `
            <li><span class="go-priority-num">${index + 1}</span><span><strong>${escapeHTML(item.label)}</strong><br>${escapeHTML(item.message)}</span></li>
        `).join("");

        const missingHTML = missing.length
            ? `<div class="go-missing">${missing.map(item => `<span>Missing: ${escapeHTML(item)}</span>`).join("")}</div>`
            : "";

        const wrapper = document.createElement("section");
        wrapper.id = "goAnalysisResult";
        wrapper.className = "go-analysis-result";
        wrapper.innerHTML = `
            <div class="go-analysis-head">
                <div><div class="go-analysis-kicker">Resume Analysis Complete</div><h2>${escapeHTML(result.status || "Resume Analysis")}</h2></div>
                <div class="go-score-pill"><strong>${clamp(result.total, 100)}%</strong><span>ATS Resume Score · ${escapeHTML(result.grade || "")}</span></div>
            </div>
            <div class="go-analysis-summary">
                <div class="go-summary-card"><h3>What this means</h3><p>${escapeHTML(result.scoreInterpretation || "Review the section scores below to prioritize improvements.")}</p></div>
                <div class="go-summary-card"><h3>What's already strong</h3><ul class="go-strength-list">${strengthHTML}</ul></div>
            </div>
            <h3 style="margin:0 0 12px;font-size:18px">Score Breakdown</h3>
            <div class="go-section-grid">${sectionHTML}</div>
            <div class="go-priority-wrap"><h3>Top Improvements</h3><ul class="go-priority-list">${priorityHTML || "<li>Your resume has no major flagged weaknesses.</li>"}</ul>${missingHTML}</div>
            <div class="go-analysis-note">ATS score is an internal resume-quality signal, not a guarantee of interview selection. Tailor the resume to each job description for the strongest result.</div>
        `;

        anchor.insertAdjacentElement("afterend", wrapper);
        wrapper.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    // Wait until scoring.js has exposed its public function.
    const originalCalculate = window.calculateFullATSScore;
    if (typeof originalCalculate === "function") {
        window.calculateFullATSScore = function (resume) {
            const base = originalCalculate(resume);
            const enriched = enrichResult(base, resume);
            window.latestGOResumeAnalysis = enriched;
            setTimeout(() => render(enriched), 0);
            window.dispatchEvent(new CustomEvent("go:analysis-complete", { detail: enriched }));
            return enriched;
        };
    } else {
        console.warn("GO RESUME Insights: scoring engine was not loaded before insights.js.");
    }

    window.GO_RESUME_INSIGHTS = {
        enrichResult,
        render
    };
})();
