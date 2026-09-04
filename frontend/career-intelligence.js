// GO RESUME — Career Intelligence UI
// Displays ML role ranking, career fit and skill gaps.

(function installCareerIntelligenceUI() {
    const REPORT_ID = "goResumeAnalysisReport";
    const CARD_ID = "goResumeCareerIntelligence";

    function escapeHTML(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/\"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function ensureStyles() {
        if (document.getElementById("goResumeCareerIntelligenceStyles")) return;
        const style = document.createElement("style");
        style.id = "goResumeCareerIntelligenceStyles";
        style.textContent = `
            #${CARD_ID}{margin-top:24px;padding:22px;border:1px solid rgba(124,92,255,.24);border-radius:20px;background:linear-gradient(135deg,rgba(95,140,255,.10),rgba(124,92,255,.08))}
            #${CARD_ID} .ci-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:16px}
            #${CARD_ID} .ci-eyebrow{font-size:10px;letter-spacing:.16em;text-transform:uppercase;opacity:.55;margin-bottom:7px}
            #${CARD_ID} h3{margin:0;font-size:19px}
            #${CARD_ID} .ci-note{font-size:12px;opacity:.58;line-height:1.45;margin-top:5px}
            #${CARD_ID} .ci-model{font-size:10px;padding:5px 9px;border-radius:999px;border:1px solid rgba(255,255,255,.12);opacity:.65;white-space:nowrap}
            #${CARD_ID} .ci-main{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(260px,1fr);gap:16px}
            #${CARD_ID} .ci-primary{padding:18px;border-radius:16px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08)}
            #${CARD_ID} .ci-label{font-size:11px;opacity:.55;text-transform:uppercase;letter-spacing:.07em}
            #${CARD_ID} .ci-role{font-size:28px;font-weight:850;line-height:1.15;margin-top:7px}
            #${CARD_ID} .ci-confidence{margin-top:7px;font-size:13px;opacity:.72}
            #${CARD_ID} .ci-fit{margin-top:18px}.ci-fit-head{display:flex;justify-content:space-between;font-size:11px;opacity:.68;margin-bottom:6px}
            #${CARD_ID} .ci-fit-bar{height:8px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}
            #${CARD_ID} .ci-fit-fill{height:100%;border-radius:inherit;background:linear-gradient(90deg,#5f8cff,#7c5cff)}
            #${CARD_ID} .ci-target{margin-top:14px;padding-top:14px;border-top:1px solid rgba(255,255,255,.08)}
            #${CARD_ID} .ci-target-head{display:flex;justify-content:space-between;gap:10px;font-size:11px;margin-bottom:6px}
            #${CARD_ID} .ci-target-head span{opacity:.62}.ci-target-head strong{font-size:12px}
            #${CARD_ID} .ci-target-note{font-size:10px;opacity:.45;line-height:1.4}
            #${CARD_ID} .ci-list{display:grid;gap:11px}.ci-row{display:grid;grid-template-columns:1fr 58px;gap:10px;align-items:center}
            #${CARD_ID} .ci-row-name{font-size:12px;opacity:.78;margin-bottom:5px}.ci-bar{height:6px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}
            #${CARD_ID} .ci-fill{height:100%;border-radius:inherit;background:linear-gradient(90deg,#5f8cff,#7c5cff)}.ci-pct{text-align:right;font-size:11px;font-weight:800}
            #${CARD_ID} .ci-gaps{margin-top:18px;padding-top:17px;border-top:1px solid rgba(255,255,255,.08)}
            #${CARD_ID} .ci-gaps-title{font-size:12px;font-weight:750;margin-bottom:9px}.ci-tags{display:flex;flex-wrap:wrap;gap:7px}
            #${CARD_ID} .ci-tag{font-size:11px;padding:6px 9px;border-radius:999px;background:rgba(255,120,120,.08);border:1px solid rgba(255,120,120,.15);opacity:.82}
            #${CARD_ID} .ci-no-gaps{font-size:12px;opacity:.62}.ci-disclaimer{margin:14px 0 0;font-size:11px;opacity:.45;line-height:1.45}
            #${CARD_ID} .ci-explainer{margin-top:14px;padding:12px 14px;border-radius:12px;background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.06);font-size:11px;line-height:1.5;opacity:.7}
            #${CARD_ID} .ci-explainer strong{opacity:1}
            @media(max-width:700px){#${CARD_ID} .ci-main{grid-template-columns:1fr}#${CARD_ID} .ci-head{flex-direction:column}}
        `;
        document.head.appendChild(style);
    }

    function updateTargetJobFit() {
        const card = document.getElementById(CARD_ID);
        const result = window.latestJobMatchResult;
        if (!card || !result || typeof result.score !== "number") return;
        let target = card.querySelector(".ci-target");
        if (!target) {
            const primary = card.querySelector(".ci-primary");
            if (!primary) return;
            target = document.createElement("div");
            target.className = "ci-target";
            primary.appendChild(target);
        }
        const score = Math.max(0, Math.min(100, Number(result.score) || 0));
        target.innerHTML = `<div class="ci-target-head"><span>Target job fit</span><strong>${score}/100</strong></div><div class="ci-target-note">Exact job-description match. This is different from the model's general role fit above.</div>`;
    }

    function render(payload) {
        const report = document.getElementById(REPORT_ID);
        if (!report || !payload) return false;
        const predictions = Array.isArray(payload.predictions) ? payload.predictions : [];
        if (!predictions.length) return false;

        let card = document.getElementById(CARD_ID);
        if (!card) { ensureStyles(); card = document.createElement("section"); card.id = CARD_ID; report.appendChild(card); }

        const primary = predictions[0];
        const confidence = Math.max(0, Math.min(100, Number(primary.confidence) || 0));
        const fit = Math.max(0, Math.min(100, Number(primary.careerFit) || 0));
        const modelName = payload.model === "multinomial_naive_bayes" ? "Naive Bayes ML" : String(payload.model || "ML model");
        const rows = predictions.slice(0, 3).map(item => {
            const value = Math.max(0, Math.min(100, Number(item.confidence) || 0));
            return `<div class="ci-row"><div><div class="ci-row-name">${escapeHTML(item.role)}</div><div class="ci-bar"><div class="ci-fill" style="width:${value}%"></div></div></div><div class="ci-pct">${value}%</div></div>`;
        }).join("");
        const gaps = Array.isArray(primary.missingSkills) ? primary.missingSkills : [];
        const gapMarkup = gaps.length
            ? gaps.slice(0, 6).map(skill => `<span class="ci-tag">${escapeHTML(skill)}</span>`).join("")
            : `<span class="ci-no-gaps">Strong coverage of the model's required skills for this role.</span>`;

        card.innerHTML = `
            <div class="ci-head"><div><div class="ci-eyebrow">Career Intelligence</div><h3>ML-based career fit analysis</h3>
            <div class="ci-note">Role prediction is combined with role-specific skill coverage to show where your profile fits and what to learn next.</div></div>
            <span class="ci-model">${escapeHTML(modelName)} · v${escapeHTML(payload.modelVersion || "1.0.0")}</span></div>
            <div class="ci-main"><div class="ci-primary"><div class="ci-label">Top predicted role</div><div class="ci-role">${escapeHTML(primary.role)}</div>
            <div class="ci-confidence">Model match: <strong>${confidence}%</strong></div><div class="ci-fit"><div class="ci-fit-head"><span>Career fit</span><strong>${fit}%</strong></div>
            <div class="ci-fit-bar"><div class="ci-fit-fill" style="width:${fit}%"></div></div></div></div><div class="ci-list">${rows}</div></div>
            <div class="ci-explainer"><strong>How to read these numbers:</strong> Model match shows how strongly your resume resembles the language patterns learned for this role. Career fit measures your coverage of this role's required and preferred skills. Model match is not a hiring probability.</div>
            <div class="ci-gaps"><div class="ci-gaps-title">Priority skill gaps for ${escapeHTML(primary.role)}</div><div class="ci-tags">${gapMarkup}</div></div>
            <p class="ci-disclaimer">Baseline model trained on ${escapeHTML(payload.trainingDocuments || 0)} curated examples. Career fit is a transparent skill-coverage estimate, not a hiring decision.</p>`;
        updateTargetJobFit();
        return true;
    }

    function waitAndRender(payload) {
        let attempts = 0;
        const timer = setInterval(() => {
            attempts += 1;
            const report = document.getElementById(REPORT_ID);
            if (report && report.innerHTML.trim()) { clearInterval(timer); render(payload); }
            else if (attempts >= 75) clearInterval(timer);
        }, 80);
    }

    window.addEventListener("goResume:analysis-complete", event => {
        const payload = event.detail?.careerIntelligence;
        if (payload?.available === false) return;
        waitAndRender(payload);
    });

    setInterval(updateTargetJobFit, 1000);
})();
