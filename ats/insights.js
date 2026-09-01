// ============================================
// GO RESUME — ANALYSIS INSIGHTS V2
// ============================================
// Enriches the finalized ATS result with strengths,
// priorities and an action plan.
//
// IMPORTANT:
// This module no longer renders its own standalone report.
// report/report.js is the single source of truth for the
// visible analysis report, preventing duplicate ATS scores.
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
        "experience", "skills", "projects", "summary", "structure",
        "contact", "achievements", "education", "certifications"
    ];

    function clamp(value, max) {
        return Math.max(0, Math.min(max, Math.round(Number(value) || 0)));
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

    function enrichResult(result, resume) {
        const details = sectionDetails(result);
        const sorted = [...details].sort((a, b) => a.percentage - b.percentage);
        const strengths = [...details]
            .filter(item => item.percentage >= 80)
            .sort((a, b) => b.percentage - a.percentage)
            .slice(0, 4);

        const feedback = result.feedback || [];
        const priorities = [];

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

    // scoring.js is loaded before this file in frontend/home.html.
    // Enrich the result but deliberately do NOT create another visible report.
    const originalCalculate = window.calculateFullATSScore;
    if (typeof originalCalculate === "function") {
        window.calculateFullATSScore = function (resume) {
            const base = originalCalculate(resume);
            const enriched = enrichResult(base, resume);
            window.latestGOResumeAnalysis = enriched;
            window.dispatchEvent(new CustomEvent("go:analysis-complete", { detail: enriched }));
            return enriched;
        };
    } else {
        console.warn("GO RESUME Insights: scoring engine was not loaded before insights.js.");
    }

    window.GO_RESUME_INSIGHTS = {
        enrichResult,
        sectionDetails
    };
})();
