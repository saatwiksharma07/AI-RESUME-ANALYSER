// GO RESUME - Job Match UI V5
(function () {
    const upload = document.getElementById("upload");
    if (!upload || document.getElementById("jobMatchSection")) return;

    const style = document.createElement("style");
    style.textContent = `
      #jobMatchSection{width:min(980px,calc(100% - 40px));margin:30px auto 70px;padding:30px;border:1px solid rgba(255,255,255,.10);border-radius:24px;background:rgba(11,18,32,.92);color:#fff;font-family:inherit;box-shadow:0 20px 60px rgba(0,0,0,.22)}
      #jobMatchSection h2{margin:0 0 8px;font-size:26px} #jobMatchSection>p{margin:0 0 20px;opacity:.65;font-size:14px}
      #jobDescriptionInput{width:100%;min-height:190px;box-sizing:border-box;resize:vertical;padding:16px;border-radius:14px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.045);color:#fff;font:inherit;outline:none}
      #jobDescriptionInput:focus{border-color:rgba(95,140,255,.7);box-shadow:0 0 0 3px rgba(95,140,255,.12)}
      #jobMatchBtn{margin-top:13px;padding:12px 20px;border:0;border-radius:12px;background:#668cff;color:#fff;font-weight:700;cursor:pointer}
      #jobMatchBtn:hover{filter:brightness(1.08)} #jobMatchStatus{margin:10px 0 0;font-size:12px;opacity:.55}
      .job-match-result{display:none;margin-top:24px}.job-match-result.visible{display:block}
      .job-match-score{font-size:54px;font-weight:850;line-height:1}.job-match-score span{font-size:18px;opacity:.5}.job-match-label{opacity:.6;margin:5px 0 12px}
      .job-match-summary{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:20px}.job-match-summary span{padding:7px 10px;border-radius:999px;background:rgba(255,255,255,.06);font-size:11px;opacity:.75}
      .job-match-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:22px}.job-match-grid>div{padding:14px;border-radius:13px;background:rgba(255,255,255,.045)}.job-match-grid strong{display:block;font-size:22px}.job-match-grid span{font-size:10px;opacity:.5;text-transform:uppercase}
      .job-match-row{display:flex;justify-content:space-between;align-items:center;gap:18px;padding:10px 0;border-top:1px solid rgba(255,255,255,.08);font-size:13px}.job-match-row>span{display:flex;align-items:baseline;gap:5px;min-width:0}.job-match-row b{font-weight:800}.job-match-row small{font-size:10px;line-height:1.2;opacity:.58;white-space:nowrap}.job-match-row strong{font-size:11px;white-space:nowrap}.status-demonstrated{opacity:.95}.status-mentioned{opacity:.65}.status-missing{opacity:.45}
      .job-match-muted{font-size:13px;opacity:.55}.job-match-result h4{margin:20px 0 8px}.job-match-result ul{padding-left:19px}.job-match-result li{margin:6px 0;font-size:13px;opacity:.72}
      @media(max-width:700px){#jobMatchSection{width:calc(100% - 24px);padding:20px}.job-match-grid{grid-template-columns:repeat(2,1fr)}.job-match-row{gap:10px}.job-match-row>span{gap:4px}.job-match-row small{font-size:9px}}
    `;
    document.head.appendChild(style);

    const section = document.createElement("section");
    section.id = "jobMatchSection";
    section.innerHTML = `
      <h2>🎯 Match Your Resume to a Job</h2>
      <p>Paste a complete job description. GO RESUME checks technical requirements, experience, projects, keywords and career evidence, then explains where your resume fits or falls short.</p>
      <textarea id="jobDescriptionInput" aria-label="Job description" placeholder="Example: We are looking for a Python developer with experience in FastAPI, PostgreSQL, Docker and AWS..."></textarea>
      <button type="button" id="jobMatchBtn">Analyze Job Match</button>
      <div id="jobMatchStatus">Your resume must be analyzed first.</div>
      <div id="jobMatchResult" class="job-match-result" aria-live="polite"></div>
    `;
    upload.parentNode.insertBefore(section, upload.nextSibling);
})();
