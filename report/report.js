// ============================================
// GO RESUME ANALYZER — REPORT UI V3
// ============================================
// Displays one finalized analysis result.
// GitHub project evidence is shown only after the
// complete GitHub analysis has finished.
// ============================================

(function installAnalysisReport() {
    const REPORT_ID = "goResumeAnalysisReport";

    function escapeHTML(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function safeUrl(value) {
        const url = String(value || "").trim();
        return /^https:\/\/github\.com\/[a-z0-9._-]+\/[a-z0-9._-]+(?:[/?#].*)?$/i.test(url) ? url : "";
    }

    function prettyName(key) {
        const names = {
            contact: "Contact",
            structure: "Structure",
            summary: "Summary",
            skills: "Skills",
            experience: "Experience",
            projects: "Projects",
            achievements: "Achievements",
            education: "Education",
            certifications: "Certifications",
            github: "GitHub",
            linkedin: "LinkedIn",
            educationCertifications: "Education + Certifications"
        };
        return names[key] || key;
    }

    function ensureStyles() {
        if (document.getElementById("goResumeReportStyles")) return;
        const style = document.createElement("style");
        style.id = "goResumeReportStyles";
        style.textContent = `
            #${REPORT_ID}{width:min(1180px,calc(100% - 40px));margin:42px auto 90px;padding:34px;border:1px solid rgba(255,255,255,.10);border-radius:26px;background:rgba(11,18,32,.94);box-shadow:0 28px 90px rgba(0,0,0,.30);color:#fff;display:none;font-family:inherit}
            #${REPORT_ID}.visible{display:block}
            .gr-top{display:flex;align-items:flex-start;justify-content:space-between;gap:24px;margin-bottom:26px}
            .gr-eyebrow{font-size:11px;letter-spacing:.18em;text-transform:uppercase;opacity:.55;margin-bottom:8px}
            .gr-title{margin:0;font-size:32px;line-height:1.15}.gr-subtitle{margin:9px 0 0;opacity:.65;font-size:14px}
            .gr-score-pair{display:grid;grid-template-columns:1fr 1fr;gap:12px;min-width:360px}
            .gr-score-box{padding:18px 20px;border:1px solid rgba(255,255,255,.10);border-radius:18px;background:rgba(255,255,255,.045)}
            .gr-score-box.primary{background:linear-gradient(135deg,rgba(95,140,255,.15),rgba(124,92,255,.10))}
            .gr-score-number{font-size:36px;font-weight:850;line-height:1}.gr-score-label{font-size:12px;margin-top:7px;opacity:.58}.gr-score-grade{font-size:12px;margin-top:5px;opacity:.78}
            .gr-section{margin-top:24px}.gr-section-head{display:flex;justify-content:space-between;align-items:end;margin-bottom:12px}.gr-section h3{margin:0;font-size:19px}.gr-section-note{font-size:12px;opacity:.5}
            .gr-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
            .gr-card,.gr-panel{border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.035)}
            .gr-card{padding:16px;border-radius:15px}.gr-card-top{display:flex;justify-content:space-between;gap:10px;margin-bottom:11px}.gr-card-name{font-weight:600;font-size:14px}.gr-card-score{font-weight:800;font-size:13px;white-space:nowrap}.gr-bar{height:6px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}.gr-bar-fill{height:100%;border-radius:inherit;background:linear-gradient(90deg,#5f8cff,#7c5cff)}
            .gr-bottom{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:18px}.gr-panel{padding:21px;border-radius:18px}.gr-panel h3{margin:0 0 13px;font-size:16px}.gr-list{margin:0;padding-left:19px}.gr-list li{margin:7px 0;opacity:.78;line-height:1.45;font-size:13px}
            .gr-metrics{display:grid;grid-template-columns:repeat(6,1fr);gap:10px}.gr-metric{padding:13px;border-radius:12px;background:rgba(255,255,255,.04)}.gr-metric-value{display:block;font-size:21px;font-weight:800}.gr-metric-label{display:block;margin-top:3px;font-size:10px;opacity:.52;text-transform:uppercase;letter-spacing:.05em}
            .gr-projects{margin-top:16px}.gr-match{padding:16px 0;border-top:1px solid rgba(255,255,255,.08)}.gr-match:first-child{border-top:0;padding-top:0}.gr-match-head{display:flex;justify-content:space-between;gap:16px;align-items:center}.gr-match-title{font-weight:700;font-size:14px}.gr-match-repo{font-size:12px;opacity:.65;margin-top:4px}.gr-match-repo a{color:#8baaff;text-decoration:none}.gr-match-repo a:hover{text-decoration:underline}.gr-confidence{font-weight:800;font-size:13px;white-space:nowrap}.gr-match-reasons{margin:7px 0 0;padding-left:17px}.gr-match-reasons li{font-size:11px;opacity:.58;margin:3px 0}.gr-match-status{display:inline-flex;margin-top:9px;padding:4px 8px;border-radius:999px;background:rgba(75,210,140,.09);border:1px solid rgba(75,210,140,.18);font-size:10px;color:#8ee8bd}.gr-no-github{border-color:rgba(251,191,36,.15)}
            .gr-empty{margin:0;opacity:.58;font-size:13px}.gr-live-badge{display:inline-flex;align-items:center;gap:6px;font-size:11px;padding:5px 9px;border-radius:999px;background:rgba(75,210,140,.10);border:1px solid rgba(75,210,140,.20);opacity:.9}
            @media(max-width:900px){.gr-grid{grid-template-columns:repeat(2,1fr)}.gr-score-pair{min-width:0}.gr-top{flex-direction:column}.gr-score-pair{width:100%}.gr-metrics{grid-template-columns:repeat(3,1fr)}}
            @media(max-width:620px){#${REPORT_ID}{width:calc(100% - 24px);padding:21px}.gr-grid{grid-template-columns:1fr}.gr-bottom{grid-template-columns:1fr}.gr-score-pair{grid-template-columns:1fr}.gr-metrics{grid-template-columns:repeat(2,1fr)}.gr-match-head{align-items:flex-start;flex-direction:column}}
        `;
        document.head.appendChild(style);
    }

    function ensureContainer() {
        let container = document.getElementById(REPORT_ID);
        if (container) return container;
        ensureStyles();
        container = document.createElement("section");
        container.id = REPORT_ID;
        container.setAttribute("aria-live", "polite");
        const uploadSection = document.getElementById("upload");
        if (uploadSection && uploadSection.parentNode) uploadSection.parentNode.insertBefore(container, uploadSection.nextSibling);
        else document.body.appendChild(container);
        return container;
    }

    function maxForCareer(key) {
        const max = { experience:25, projects:25, skills:15, github:15, linkedin:10, achievements:5, educationCertifications:5 };
        return max[key] || 0;
    }

    function maxForResume(key) {
        const max = { contact:5, structure:10, summary:10, skills:15, experience:20, projects:20, achievements:10, education:5, certifications:5 };
        return max[key] || 0;
    }

    function renderCards(sections, maxFn) {
        return Object.entries(sections || {}).map(([key, value]) => {
            const raw = Number(value || 0);
            const max = maxFn(key);
            if (!max) return "";
            // Never allow a malformed section score to display above its defined maximum.
            const numeric = Math.max(0, Math.min(max, Math.round(raw)));
            const percent = numeric / max * 100;
            return `<div class="gr-card"><div class="gr-card-top"><span class="gr-card-name">${escapeHTML(prettyName(key))}</span><span class="gr-card-score">${numeric}/${max}</span></div><div class="gr-bar"><div class="gr-bar-fill" style="width:${percent}%"></div></div></div>`;
        }).join("");
    }

    function renderList(items, fallback) {
        const rows = (items || []).slice(0, 8).map(item => `<li>${escapeHTML(item)}</li>`).join("");
        return rows || `<li>${escapeHTML(fallback)}</li>`;
    }

    function renderProjectMatches(matches) {
        if (!matches || !matches.length) {
            return `<div class="gr-panel gr-projects"><h3>Resume ↔ GitHub Project Verification</h3><p class="gr-empty">No resume projects could be confidently matched to public GitHub repositories.</p></div>`;
        }

        const rows = matches.slice(0, 8).map(match => {
            const reasons = (match.reasons || []).slice(0, 4).map(reason => `<li>${escapeHTML(reason)}</li>`).join("");
            const repoUrl = safeUrl(match.repositoryUrl);
            const repoLabel = escapeHTML(match.repository || "Repository");
            const repo = repoUrl
                ? `<a href="${escapeHTML(repoUrl)}" target="_blank" rel="noopener noreferrer">${repoLabel}</a>`
                : repoLabel;
            const confidence = Math.max(0, Math.min(100, Number(match.confidence) || 0));

            return `<div class="gr-match">
                <div class="gr-match-head">
                    <div>
                        <div class="gr-match-title">${escapeHTML(match.projectTitle || "Resume project")}</div>
                        <div class="gr-match-repo">GitHub: ${repo}</div>
                    </div>
                    <div class="gr-confidence">${confidence}% match</div>
                </div>
                <span class="gr-match-status">✓ Public repository evidence verified</span>
                <ul class="gr-match-reasons">${reasons || "<li>Repository evidence was reviewed during the final GitHub analysis.</li>"}</ul>
            </div>`;
        }).join("");

        return `<div class="gr-panel gr-projects"><h3>Resume ↔ GitHub Project Verification</h3><p class="gr-empty" style="margin-bottom:14px">Only confident matches are shown. The repository evidence was collected before this final report was generated.</p>${rows}</div>`;
    }

    function render(result) {
        if (!result || typeof result !== "object") return;

        const container = ensureContainer();
        const resumeResult = result.resumeScoreResult || { total: result.resumeScore ?? result.total, sections: result.sections || {}, feedback: result.feedback || [] };
        const careerResult = result.careerProfileResult || result;
        const github = result.githubAnalysis || null;
        const metrics = github && github.metrics || {};
        const resumeScore = Math.max(0, Math.min(100, Math.round(Number(result.resumeScore ?? resumeResult.total ?? 0))));
        const careerScore = Math.max(0, Math.min(100, Math.round(Number(result.careerProfileScore ?? result.total ?? 0))));
        const careerGrade = careerResult.grade || result.grade || "";
        const careerStatus = careerResult.status || result.status || "Analysis complete";
        const careerSections = result.careerSections || (careerResult && careerResult.sections) || {};

        container.innerHTML = `
            <div class="gr-top">
                <div>
                    <div class="gr-eyebrow">Resume Analysis Complete</div>
                    <h2 class="gr-title">Your Resume & Career Profile</h2>
                    <p class="gr-subtitle">${escapeHTML(careerStatus)} · Career Profile Grade ${escapeHTML(careerGrade)}</p>
                </div>
                <div class="gr-score-pair">
                    <div class="gr-score-box"><div class="gr-score-number">${resumeScore}</div><div class="gr-score-label">ATS Resume Score / 100</div><div class="gr-score-grade">Document quality</div></div>
                    <div class="gr-score-box primary"><div class="gr-score-number">${careerScore}</div><div class="gr-score-label">Career Profile Score / 100</div><div class="gr-score-grade">Skills + evidence + profile</div></div>
                </div>
            </div>

            <div class="gr-section">
                <div class="gr-section-head"><h3>ATS Resume Score</h3><span class="gr-section-note">How strong the resume document is</span></div>
                <div class="gr-grid">${renderCards(resumeResult.sections, maxForResume)}</div>
            </div>

            <div class="gr-section">
                <div class="gr-section-head"><h3>Career Profile Score</h3><span class="gr-section-note">How strongly the candidate is supported by evidence</span></div>
                <div class="gr-grid">${renderCards(careerSections, maxForCareer)}</div>
            </div>

            <div class="gr-bottom">
                <div class="gr-panel"><h3>What to improve</h3><ul class="gr-list">${renderList(result.feedback, "Your current profile has no major rule-based warnings.")}</ul></div>
                <div class="gr-panel"><h3>Resume-specific improvements</h3><ul class="gr-list">${renderList(resumeResult.feedback, "The resume structure and content are in good shape.")}</ul></div>
            </div>

            ${github ? `
            <div class="gr-section">
                <div class="gr-section-head"><h3>Live GitHub Evidence</h3><span class="gr-live-badge">● Verified from public GitHub</span></div>
                <div class="gr-panel">
                    <div class="gr-metrics">
                        <div class="gr-metric"><span class="gr-metric-value">${escapeHTML(metrics.publicRepos ?? 0)}</span><span class="gr-metric-label">Public repos</span></div>
                        <div class="gr-metric"><span class="gr-metric-value">${escapeHTML(metrics.followers ?? 0)}</span><span class="gr-metric-label">Followers</span></div>
                        <div class="gr-metric"><span class="gr-metric-value">${escapeHTML(metrics.totalStars ?? 0)}</span><span class="gr-metric-label">Stars</span></div>
                        <div class="gr-metric"><span class="gr-metric-value">${escapeHTML(metrics.readmeCoverage ?? 0)}%</span><span class="gr-metric-label">README coverage</span></div>
                        <div class="gr-metric"><span class="gr-metric-value">${escapeHTML(metrics.matchedResumeProjects ?? 0)}</span><span class="gr-metric-label">Verified projects</span></div>
                        <div class="gr-metric"><span class="gr-metric-value">${escapeHTML(metrics.matchingResumeSkills ?? 0)}</span><span class="gr-metric-label">Verified skills</span></div>
                    </div>
                </div>
            </div>
            ${renderProjectMatches(github.projectMatches)}
            ` : `
            <div class="gr-section"><div class="gr-panel gr-no-github"><h3>GitHub Verification</h3><p class="gr-empty">No live GitHub evidence was available for this analysis.</p></div></div>
            `}
        `;

        container.classList.add("visible");

        if (window.__goResumeReportScrollOnNextRender) {
            window.__goResumeReportScrollOnNextRender = false;
            container.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    }

    function watchForResult() {
        let lastSignature = "";
        let attempts = 0;

        const timer = setInterval(() => {
            attempts++;
            try {
                if (typeof latestATSResult === "undefined" || !latestATSResult) {
                    if (attempts > 120) clearInterval(timer);
                    return;
                }

                const result = latestATSResult;
                const signature = JSON.stringify({
                    resumeScore: result.resumeScore,
                    careerScore: result.careerProfileScore ?? result.total,
                    githubScore: result.githubScore ?? (result.sections && result.sections.github),
                    githubAvailable: Boolean(result.githubAnalysis),
                    projectMatches: result.githubAnalysis && result.githubAnalysis.projectMatches,
                    feedback: result.feedback && result.feedback.length
                });

                if (signature !== lastSignature) {
                    lastSignature = signature;
                    render(result);
                }

                if (attempts > 300) clearInterval(timer);
            } catch (_) {}
        }, 500);
    }

    document.addEventListener("DOMContentLoaded", () => {
        ensureStyles();
        watchForResult();
    });

    window.renderGoResumeReport = render;
})();
