// GO RESUME — Parsed Resume Details
// Gives the user a transparent view of what the parser actually extracted.
(function () {
    "use strict";

    const ID = "goResumeParsedDetails";

    function esc(value) {
        return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\"/g, "&quot;").replace(/'/g, "&#039;");
    }

    function text(value) {
        if (value == null) return "";
        if (typeof value === "string") return value;
        if (Array.isArray(value)) return value.map(text).filter(Boolean).join("; ");
        if (typeof value === "object") return [value.role, value.position, value.company, value.organization, value.title, value.degree, value.college, value.university, value.year, value.duration, value.description].filter(Boolean).map(text).join(" — ");
        return String(value);
    }

    function list(items, limit = 8) {
        return (Array.isArray(items) ? items : []).slice(0, limit).map(item => `<li>${esc(text(item))}</li>`).join("") || `<li class="rd-muted">Not detected</li>`;
    }

    function installStyles() {
        if (document.getElementById("goResumeParsedDetailsStyles")) return;
        const style = document.createElement("style");
        style.id = "goResumeParsedDetailsStyles";
        style.textContent = `
            #${ID}{margin-top:24px}.rd-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.rd-panel{padding:20px;border:1px solid rgba(255,255,255,.08);border-radius:18px;background:rgba(255,255,255,.035)}.rd-panel h3{margin:0 0 12px;font-size:16px}.rd-panel ul{margin:0;padding-left:19px}.rd-panel li{margin:7px 0;font-size:12px;line-height:1.5;opacity:.78}.rd-tags{display:flex;flex-wrap:wrap;gap:7px}.rd-tag{font-size:11px;padding:6px 9px;border-radius:999px;background:rgba(95,140,255,.08);border:1px solid rgba(95,140,255,.14)}.rd-muted{opacity:.45!important}.rd-contact{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}.rd-contact span{font-size:11px;padding:6px 9px;border-radius:999px;background:rgba(255,255,255,.04);opacity:.7}.rd-summary{font-size:12px;line-height:1.6;opacity:.72}.rd-header{display:flex;justify-content:space-between;align-items:end;gap:12px;margin-bottom:12px}.rd-header h3{margin:0;font-size:19px}.rd-header span{font-size:11px;opacity:.5}@media(max-width:700px){.rd-grid{grid-template-columns:1fr}}
        `;
        document.head.appendChild(style);
    }

    function render() {
        const report = document.getElementById("goResumeAnalysisReport");
        const resume = window.resumeData;
        if (!report || !resume) return;

        let section = document.getElementById(ID);
        if (!section) { installStyles(); section = document.createElement("section"); section.id = ID; report.appendChild(section); }

        const skills = Array.isArray(resume.skills) ? resume.skills : [];
        const contact = [resume.name, resume.email, resume.phone, resume.linkedin, resume.github].filter(Boolean);
        section.innerHTML = `
            <div class="rd-header"><h3>Parsed Resume Details</h3><span>Transparent parser output</span></div>
            <div class="rd-contact">${contact.map(item => `<span>${esc(item)}</span>`).join("") || '<span>Contact details not detected</span>'}</div>
            ${resume.summary ? `<div class="rd-panel" style="margin-bottom:16px"><h3>Professional Summary</h3><div class="rd-summary">${esc(resume.summary)}</div></div>` : ""}
            <div class="rd-grid">
                <div class="rd-panel"><h3>Education</h3><ul>${list(resume.education, 8)}</ul></div>
                <div class="rd-panel"><h3>Work Experience</h3><ul>${list(resume.experience, 8)}</ul></div>
                <div class="rd-panel"><h3>Positions of Responsibility</h3><ul>${list(resume.positions, 8)}</ul></div>
                <div class="rd-panel"><h3>Achievements & Awards</h3><ul>${list(resume.achievements, 8)}</ul></div>
                <div class="rd-panel"><h3>Projects</h3><ul>${list(resume.projects, 8)}</ul></div>
                <div class="rd-panel"><h3>Certifications</h3><ul>${list(resume.certifications, 8)}</ul></div>
                <div class="rd-panel"><h3>Skills (${skills.length})</h3><div class="rd-tags">${skills.slice(0,60).map(item => `<span class="rd-tag">${esc(item)}</span>`).join("") || '<span class="rd-muted">Not detected</span>'}</div></div>
                <div class="rd-panel"><h3>Languages & Interests</h3><ul>${list([...(resume.languages || []), ...(resume.interests || [])], 12)}</ul></div>
            </div>`;
    }

    window.addEventListener("goResume:analysis-complete", () => setTimeout(render, 100));
    const observer = new MutationObserver(() => { if (document.getElementById("goResumeAnalysisReport")) render(); });
    observer.observe(document.body, { childList: true, subtree: true });
})();
