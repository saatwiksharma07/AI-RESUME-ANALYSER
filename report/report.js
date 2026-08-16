// ============================================
// LIVE ANALYSIS REPORT UI
// ============================================
// Renders the current ATS result on the homepage.
// The report updates again when the live GitHub
// analyzer replaces the initial GitHub score.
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

    function scoreClass(score) {
        if (score >= 90) return "excellent";
        if (score >= 80) return "very-good";
        if (score >= 70) return "good";
        return "needs-work";
    }

    function prettyName(key) {
        const names = {
            projects: "Projects",
            experience: "Experience",
            skills: "Skills",
            github: "GitHub",
            linkedin: "LinkedIn",
            content: "Resume Content",
            education: "Education",
            certifications: "Certifications"
        };

        return names[key] || key;
    }

    function ensureStyles() {

        if (document.getElementById("goResumeReportStyles")) {
            return;
        }

        const style = document.createElement("style");
        style.id = "goResumeReportStyles";

        style.textContent = `
            #${REPORT_ID} {
                width: min(1120px, calc(100% - 40px));
                margin: 40px auto 80px;
                padding: 34px;
                border: 1px solid rgba(255,255,255,.10);
                border-radius: 24px;
                background: rgba(11,18,32,.88);
                box-shadow: 0 24px 70px rgba(0,0,0,.28);
                color: #fff;
                display: none;
            }

            #${REPORT_ID}.visible { display: block; }

            .gr-header {
                display:flex;
                align-items:flex-end;
                justify-content:space-between;
                gap:24px;
                margin-bottom:28px;
            }

            .gr-eyebrow {
                font-size:12px;
                letter-spacing:.16em;
                text-transform:uppercase;
                opacity:.62;
                margin-bottom:8px;
            }

            .gr-title { margin:0; font-size:30px; }
            .gr-subtitle { margin:8px 0 0; opacity:.68; }

            .gr-score {
                min-width:150px;
                text-align:center;
                padding:18px 20px;
                border:1px solid rgba(255,255,255,.10);
                border-radius:18px;
                background:rgba(255,255,255,.045);
            }

            .gr-score-number { font-size:42px; font-weight:800; line-height:1; }
            .gr-score-label { margin-top:7px; font-size:13px; opacity:.65; }

            .gr-grid {
                display:grid;
                grid-template-columns:repeat(4, minmax(0,1fr));
                gap:14px;
            }

            .gr-card {
                padding:18px;
                border:1px solid rgba(255,255,255,.08);
                border-radius:16px;
                background:rgba(255,255,255,.035);
            }

            .gr-card-top {
                display:flex;
                justify-content:space-between;
                gap:12px;
                margin-bottom:12px;
            }

            .gr-card-name { font-weight:600; }
            .gr-card-score { font-weight:800; }

            .gr-bar {
                height:7px;
                border-radius:99px;
                background:rgba(255,255,255,.08);
                overflow:hidden;
            }

            .gr-bar-fill {
                height:100%;
                border-radius:inherit;
                background:linear-gradient(90deg,#5f8cff,#7c5cff);
            }

            .gr-bottom {
                display:grid;
                grid-template-columns:1fr 1fr;
                gap:18px;
                margin-top:18px;
            }

            .gr-panel {
                padding:22px;
                border:1px solid rgba(255,255,255,.08);
                border-radius:18px;
                background:rgba(255,255,255,.035);
            }

            .gr-panel h3 { margin:0 0 15px; font-size:17px; }
            .gr-list { margin:0; padding-left:20px; }
            .gr-list li { margin:8px 0; opacity:.82; line-height:1.45; }

            .gr-github-metrics {
                display:grid;
                grid-template-columns:repeat(4,1fr);
                gap:10px;
            }

            .gr-metric {
                padding:12px;
                border-radius:12px;
                background:rgba(255,255,255,.04);
            }

            .gr-metric-value { display:block; font-size:20px; font-weight:800; }
            .gr-metric-label { display:block; margin-top:3px; font-size:11px; opacity:.55; }

            @media (max-width: 850px) {
                .gr-grid { grid-template-columns:repeat(2,1fr); }
                .gr-bottom { grid-template-columns:1fr; }
                .gr-header { align-items:flex-start; flex-direction:column; }
            }

            @media (max-width: 520px) {
                #${REPORT_ID} { width:calc(100% - 24px); padding:22px; }
                .gr-grid { grid-template-columns:1fr; }
                .gr-github-metrics { grid-template-columns:repeat(2,1fr); }
            }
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

        if (uploadSection && uploadSection.parentNode) {
            uploadSection.parentNode.insertBefore(
                container,
                uploadSection.nextSibling
            );
        } else {
            document.body.appendChild(container);
        }

        return container;
    }

    function render(result) {

        if (!result || typeof result.total !== "number") {
            return;
        }

        const container = ensureContainer();
        const sections = result.sections || {};
        const github = result.githubAnalysis;
        const githubMetrics = github && github.metrics || {};

        const sectionCards = Object.entries(sections)
            .map(([key, value]) => {
                const numeric = Number(value || 0);
                const max = key === "projects" ? 20 :
                    key === "experience" ? 20 :
                    key === "skills" ? 15 :
                    key === "github" ? 15 :
                    key === "linkedin" ? 10 :
                    key === "content" ? 10 : 5;

                const percent = Math.max(0, Math.min(100, numeric / max * 100));

                return `
                    <div class="gr-card">
                        <div class="gr-card-top">
                            <span class="gr-card-name">${escapeHTML(prettyName(key))}</span>
                            <span class="gr-card-score">${numeric}/${max}</span>
                        </div>
                        <div class="gr-bar">
                            <div class="gr-bar-fill" style="width:${percent}%"></div>
                        </div>
                    </div>
                `;
            })
            .join("");

        const feedback = (result.feedback || [])
            .slice(0, 8)
            .map(item => `<li>${escapeHTML(item)}</li>`)
            .join("");

        const strengths = (github && github.strengths || [])
            .slice(0, 6)
            .map(item => `<li>${escapeHTML(item)}</li>`)
            .join("");

        const metrics = github ? `
            <div class="gr-panel">
                <h3>Live GitHub Analysis</h3>
                <div class="gr-github-metrics">
                    <div class="gr-metric"><span class="gr-metric-value">${escapeHTML(githubMetrics.publicRepos ?? 0)}</span><span class="gr-metric-label">Public repos</span></div>
                    <div class="gr-metric"><span class="gr-metric-value">${escapeHTML(githubMetrics.followers ?? 0)}</span><span class="gr-metric-label">Followers</span></div>
                    <div class="gr-metric"><span class="gr-metric-value">${escapeHTML(githubMetrics.totalStars ?? 0)}</span><span class="gr-metric-label">Stars</span></div>
                    <div class="gr-metric"><span class="gr-metric-value">${escapeHTML(githubMetrics.recentRepos ?? 0)}</span><span class="gr-metric-label">Recent repos</span></div>
                </div>
            </div>
        ` : "";

        container.innerHTML = `
            <div class="gr-header">
                <div>
                    <div class="gr-eyebrow">Resume Analysis</div>
                    <h2 class="gr-title">Your Career Profile Score</h2>
                    <p class="gr-subtitle">${escapeHTML(result.status || "Analysis complete")} · Grade ${escapeHTML(result.grade || "")}</p>
                </div>
                <div class="gr-score">
                    <div class="gr-score-number">${escapeHTML(result.total)}</div>
                    <div class="gr-score-label">out of 100</div>
                </div>
            </div>

            <div class="gr-grid">${sectionCards}</div>

            <div class="gr-bottom">
                <div class="gr-panel">
                    <h3>What to improve</h3>
                    <ul class="gr-list">
                        ${feedback || "<li>Your current profile has no major rule-based warnings.</li>"}
                    </ul>
                </div>
                <div class="gr-panel">
                    <h3>GitHub strengths</h3>
                    <ul class="gr-list">
                        ${strengths || "<li>Live GitHub analysis will appear here when a public profile is available.</li>"}
                    </ul>
                </div>
            </div>

            ${metrics}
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

            attempts += 1;

            try {
                if (typeof latestATSResult === "undefined" || !latestATSResult) {
                    if (attempts > 120) clearInterval(timer);
                    return;
                }

                const result = latestATSResult;
                const signature = JSON.stringify({
                    total: result.total,
                    github: result.sections && result.sections.github,
                    feedback: result.feedback && result.feedback.length
                });

                if (signature !== lastSignature) {
                    lastSignature = signature;
                    render(result);
                }

                if (attempts > 240) clearInterval(timer);

            } catch (error) {
                // Keep the report isolated from the parser/scoring pipeline.
            }

        }, 500);
    }

    document.addEventListener("DOMContentLoaded", () => {
        ensureStyles();
        watchForResult();
    });

    window.renderGoResumeReport = render;

})();
