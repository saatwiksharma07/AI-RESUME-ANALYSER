// GO RESUME — Report feedback de-duplication hotfix
// Keeps general findings and resume-specific findings distinct when the
// scoring engine returns the same feedback array in both places.
(function(){
  "use strict";
  function cleanup(){
    const root=document.getElementById("goResumeAnalysisReport");
    if(!root)return;
    const panels=root.querySelectorAll(".gr-bottom .gr-panel");
    if(panels.length<2)return;
    const general=[...panels[0].querySelectorAll(".gr-list li")].map(x=>x.textContent.trim()).filter(Boolean);
    const list=panels[1].querySelector(".gr-list");
    if(!list)return;
    const items=[...list.querySelectorAll("li")];
    const remaining=items.map(x=>x.textContent.trim()).filter(Boolean).filter(x=>!general.includes(x));
    if(remaining.length===0){
      list.innerHTML="<li>No additional resume-specific improvements beyond the general findings.</li>";
      return;
    }
    list.innerHTML=remaining.slice(0,8).map(x=>`<li>${escapeHtml(x)}</li>`).join("");
  }
  function escapeHtml(v){return String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#039;");}
  window.addEventListener("goResume:analysis-complete",()=>setTimeout(cleanup,0));
  window.addEventListener("goResumeExternalAnalysisReady",()=>setTimeout(cleanup,0));
  window.addEventListener("load",()=>setTimeout(cleanup,0));
  window.goResumeCleanupReportFeedback=cleanup;
})();
