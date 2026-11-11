// GO RESUME — detailed analysis history page
(function initHistoryPage() {
  "use strict";

  const list = document.getElementById("historyList");
  const count = document.getElementById("historyCount");
  const modal = document.getElementById("historyModal");
  const accountModal = document.getElementById("accountDeletionModal");
  const toast = document.getElementById("historyToast");
  let analyses = [];

  const esc = value => String(value ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#039;");
  const score = value => { const n=Number(value); return Number.isFinite(n)?Math.max(0,Math.min(100,Math.round(n))):0; };
  const date = value => { const d=new Date(value); return Number.isNaN(d.getTime())?"Recently analyzed":d.toLocaleString([], {dateStyle:"medium",timeStyle:"short"}); };

  async function api(path="", options={}) {
    const response = await fetch(`/api/analysis/history${path}`, { credentials:"same-origin", cache:"no-store", ...options, headers:{Accept:"application/json","Content-Type":"application/json",...(options.headers||{})} });
    let data={}; try{data=await response.json();}catch(_){}
    if(!response.ok) throw new Error(data.error||"History service unavailable.");
    return data;
  }

  function pills(items, missing=false) {
    if(!Array.isArray(items)||!items.length) return `<span class="history-muted">None recorded</span>`;
    return items.slice(0,30).map(item=>`<span class="skill-pill ${missing?"missing":""}">${esc(typeof item==="object"?(item.name||item.label||item.title||""):item)}</span>`).join("");
  }

  function sectionRows(sections, maxes) {
    if(!sections||typeof sections!=="object") return `<li><span>No section data</span><span>—</span></li>`;
    return Object.entries(sections).map(([key,value])=>{
      const s=score(value), max=Number(maxes?.[key])||100;
      return `<li><span>${esc(key.replace(/([A-Z])/g," $1").replace(/^./,x=>x.toUpperCase()))}</span><span>${s}/${max}</span></li>`;
    }).join("");
  }

  function feedback(items) {
    if(!Array.isArray(items)||!items.length) return `<li>No additional recommendations were saved.</li>`;
    return items.slice(0,8).map(item=>`<li>${esc(typeof item==="object"?(item.message||item.action||item.title||JSON.stringify(item)):item)}</li>`).join("");
  }

  function jobPanel(job) {
    if(!job) return `<div class="detail-panel"><h3>Job Match</h3><p class="history-muted">No job description was analyzed for this run.</p></div>`;
    const breakdown=job.breakdown&&typeof job.breakdown==="object"?Object.entries(job.breakdown):[];
    const intelligence = job.intelligenceMatchScore == null ? null : score(job.intelligenceMatchScore);
    const evidence = job.evidenceMatchScore == null ? null : score(job.evidenceMatchScore);
    return `<div class="detail-panel"><h3>Job Match · ${esc(job.jobTitle||"Target Job")}</h3><div class="detail-list"><li><span>Intelligence Match</span><span>${intelligence == null ? score(job.score)+"%" : intelligence+"%"}</span></li>${evidence == null ? "" : `<li><span>Evidence Match</span><span>${evidence}%</span></li>`}${breakdown.map(([k,v])=>`<li><span>${esc(k)}</span><span>${esc(v)}</span></li>`).join("")}</div><h3 style="margin-top:15px">Matched skills</h3><div class="skill-pills">${pills(job.matchedSkills)}</div><h3 style="margin-top:15px">Missing skills</h3><div class="skill-pills">${pills(job.missingSkills,true)}</div>${Array.isArray(job.recommendations)&&job.recommendations.length?`<h3 style="margin-top:15px">Job recommendations</h3><ul class="detail-feedback">${feedback(job.recommendations)}</ul>`:""}</div>`;
  }

  function render() {
    count.textContent = analyses.length ? `${analyses.length} saved analys${analyses.length===1?"is":"es"} · newest first` : "No saved analyses";
    if(!analyses.length){
      list.innerHTML=`<div class="empty-history"><strong>Your analysis history is empty</strong><span>Run a resume analysis and your results will appear here.</span><br><button type="button" onclick="window.location.assign('home.html#upload')">Analyze a resume</button></div>`;
      return;
    }
    list.innerHTML=analyses.map((item,index)=>{
      const report=item.report_json||{};
      const resumeSections=report.resumeSections||{};
      const careerSections=report.careerSections||{};
      const github=report.github;
      const job=report.jobMatch;
      const jobScore=item.job_match_score==null?"—":score(item.job_match_score)+"%";
      return `<article class="history-card" id="history-${esc(item.id)}">
        <div class="history-card-main">
          <div class="history-card-top"><div><div class="history-file">${esc(item.file_name)}</div><div class="history-date">${esc(date(item.created_at))}</div></div><button class="history-open-btn" type="button" data-expand="${esc(item.id)}">View details <span>⌄</span></button></div>
          <div class="history-scores"><div class="history-score"><strong>${score(item.resume_score)}</strong><span>ATS Resume Score</span></div><div class="history-score"><strong>${score(item.career_profile_score)}</strong><span>Career Profile</span></div><div class="history-score job"><strong>${jobScore}</strong><span>Job Match Intelligence</span></div></div>
        </div>
        <div class="history-details">
          <div class="detail-grid">
            <div class="detail-panel"><h3>ATS Score Breakdown</h3><ul class="detail-list">${sectionRows(resumeSections,report.resumeSectionMax)}</ul></div>
            <div class="detail-panel"><h3>Career Profile Breakdown</h3><ul class="detail-list">${sectionRows(careerSections,report.careerSectionMax)}</ul><p class="history-muted" style="margin-top:10px">Status: ${esc(report.careerStatus||"Saved profile result")}</p></div>
            ${jobPanel(job)}
            <div class="detail-panel"><h3>GitHub Evidence</h3>${github?`<ul class="detail-list"><li><span>Verified</span><span>${github.verified?"Yes":"No"}</span></li><li><span>Public repositories</span><span>${Number(github.metrics?.publicRepos)||0}</span></li><li><span>Total stars</span><span>${Number(github.metrics?.totalStars)||0}</span></li><li><span>Matching projects</span><span>${Number(github.metrics?.matchedResumeProjects)||0}</span></li><li><span>Matching skills</span><span>${Number(github.metrics?.matchingResumeSkills)||0}</span></li></ul>`:`<p class="history-muted">No GitHub evidence was recorded.</p>`}</div>
            <div class="detail-panel"><h3>What was strong</h3><ul class="detail-feedback">${feedback(report.strengths)}</ul></div>
            <div class="detail-panel"><h3>Recommendations</h3><ul class="detail-feedback">${feedback([...(report.priorities||[]),...(report.feedback||[]),...(report.resumeFeedback||[])])}</ul></div>
          </div>
          <div class="history-detail-actions"><button class="history-delete-inline" type="button" data-delete="${esc(item.id)}">Delete this analysis</button></div>
        </div>
      </article>`;
    }).join("");

    list.querySelectorAll("[data-expand]").forEach(button=>button.addEventListener("click",()=>{
      const card=button.closest(".history-card"); const expanded=card.classList.toggle("expanded"); button.innerHTML=expanded?"Hide details <span>⌃</span>":"View details <span>⌄</span>";
    }));
    list.querySelectorAll("[data-delete]").forEach(button=>button.addEventListener("click",()=>deleteOne(button.dataset.delete)));
  }

  function showToast(message){ toast.textContent=message; toast.classList.add("show"); clearTimeout(showToast.timer); showToast.timer=setTimeout(()=>toast.classList.remove("show"),3200); }
  // Modal dialogs must own keyboard focus while open, then restore the
  // user's original trigger after dismissal (including Escape/backdrop).
  let previousFocus = null;
  const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function showDialog(root, initialFocus) {
    if (!root) return;
    previousFocus = document.activeElement;
    root.hidden = false;
    document.body.style.overflow = "hidden";
    (initialFocus || root.querySelector('[role="dialog"]'))?.focus();
  }
  function hideDialog(root) {
    if (!root) return;
    root.hidden = true;
    document.body.style.overflow = "";
    if (previousFocus?.isConnected && typeof previousFocus.focus === "function") previousFocus.focus();
    previousFocus = null;
  }
  function openModal(){ showDialog(modal, document.getElementById("historyCancelBtn")); }
  function closeModal(){ hideDialog(modal); }

  async function load(){
    count.textContent="Loading your analyses...";
    try{ const data=await api(); analyses=Array.isArray(data.analyses)?data.analyses:[]; render(); }
    catch(error){ count.textContent="Unable to load history"; list.innerHTML=`<div class="empty-history"><strong>History is unavailable</strong><span>${esc(error.message)}</span></div>`; }
  }

  async function deleteOne(id){
    if(!id) return;
    const card=document.getElementById(`history-${CSS.escape(id)}`); const button=card?.querySelector(`[data-delete="${CSS.escape(id)}"]`); if(button) button.disabled=true;
    try{ await api(`?id=${encodeURIComponent(id)}`,{method:"DELETE"}); analyses=analyses.filter(item=>item.id!==id); render(); showToast("Analysis deleted successfully."); }
    catch(error){ if(button) button.disabled=false; showToast(error.message); }
  }

  async function clearAll(){
    const button=document.getElementById("historyConfirmBtn"); if(button) {button.disabled=true;button.textContent="Clearing...";}
    try{ await api("",{method:"DELETE"}); analyses=[]; closeModal(); render(); showToast("All analysis history has been cleared."); }
    catch(error){ showToast(error.message); }
    finally { if(button){button.disabled=false;button.textContent="Yes, clear everything";} }
  }


  function openAccountModal() {
    if (!accountModal) return;
    document.getElementById("accountDeletionPassword").value = "";
    document.getElementById("accountDeletionPhrase").value = "";
    showDialog(accountModal, document.getElementById("accountDeletionPassword"));
  }
  function closeAccountModal() {
    if (!accountModal) return;
    hideDialog(accountModal);
    document.getElementById("accountDeletionPassword").value = "";
    document.getElementById("accountDeletionPhrase").value = "";
  }
  async function deleteAccount() {
    const password = document.getElementById("accountDeletionPassword");
    const phrase = document.getElementById("accountDeletionPhrase");
    const button = document.getElementById("confirmDeleteAccountBtn");
    if (!password || !phrase || !button) return;
    if (password.value.length < 8 || phrase.value !== "DELETE") {
      showToast("Enter your current password and type DELETE exactly.");
      return;
    }
    button.disabled = true;
    button.textContent = "Deleting...";
    try {
      const response = await fetch("/api/auth/me", {
        method: "DELETE", credentials: "same-origin", cache: "no-store",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ password: password.value, confirmation: phrase.value })
      });
      let data = {};
      try { data = await response.json(); } catch (_) {}
      if (!response.ok || !data.deleted)
        throw new Error(data.error || "Account deletion failed.");
      closeAccountModal();
      window.location.assign("register.html");
    } catch (error) {
      password.value = "";
      showToast(error.message || "Account deletion failed.");
    } finally {
      button.disabled = false;
      button.textContent = "Delete my account";
    }
  }

  document.getElementById("refreshHistoryBtn")?.addEventListener("click",load);
  document.getElementById("clearHistoryBtn")?.addEventListener("click",()=>analyses.length?openModal():showToast("There is no history to clear."));
  document.getElementById("historyCancelBtn")?.addEventListener("click",closeModal);
  document.getElementById("historyConfirmBtn")?.addEventListener("click",clearAll);
  modal?.querySelectorAll("[data-close-history-modal]").forEach(el=>el.addEventListener("click",closeModal));
  document.getElementById("deleteAccountBtn")?.addEventListener("click", openAccountModal);
  document.getElementById("cancelDeleteAccountBtn")?.addEventListener("click", closeAccountModal);
  document.getElementById("confirmDeleteAccountBtn")?.addEventListener("click", deleteAccount);
  accountModal?.querySelectorAll("[data-close-account-modal]").forEach(el => el.addEventListener("click", closeAccountModal));
  document.addEventListener("keydown", event => {
    const activeModal = accountModal && !accountModal.hidden ? accountModal :
      modal && !modal.hidden ? modal : null;
    if (!activeModal) return;
    if (event.key === "Escape") {
      event.preventDefault();
      if (activeModal === accountModal) closeAccountModal(); else closeModal();
      return;
    }
    if (event.key !== "Tab") return;
    const focusables = [...activeModal.querySelectorAll(focusableSelector)]
      .filter(element => element.getClientRects().length > 0);
    if (!focusables.length) {
      event.preventDefault();
      activeModal.querySelector('[role="dialog"]')?.focus();
      return;
    }
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (event.shiftKey && (document.activeElement === first || !activeModal.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !activeModal.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  });

  load();
})();