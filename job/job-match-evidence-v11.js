// GO RESUME — Job Match Evidence Bridge V1.1
// Reconciles the visible Job Match result with the Unified Evidence Engine.
(function(){
  "use strict";
  const ENGINE = "goResumeEvidence";
  const esc = v => String(v ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#039;");

  function refresh(){
    const engine = window[ENGINE];
    const input = document.getElementById("jobDescriptionInput");
    const box = document.getElementById("jobMatchV2");
    if(!engine || !engine.model || !input || !input.value.trim() || !box) return false;

    const job = engine.buildJobEvidence(input.value);
    const result = engine.matchJob(job);
    const required = result.required || {};
    const preferred = result.preferred || {};
    const reqPct = required.percentage == null ? 100 : required.percentage;
    const prefPct = preferred.percentage == null ? 100 : preferred.percentage;
    const score = Number(result.score) || 0;

    const scoreEl = box.querySelector(".jv-score strong");
    if(scoreEl) scoreEl.textContent = `${score}%`;

    const cards = box.querySelectorAll(".jv-grid .jv-card");
    if(cards[0]){
      const strong=cards[0].querySelector("strong"), small=cards[0].querySelector("small");
      if(strong) strong.textContent=`${reqPct}%`;
      if(small) small.textContent=`${required.matched || 0}/${required.total || 0} covered`;
    }
    if(cards[1]){
      const strong=cards[1].querySelector("strong"), small=cards[1].querySelector("small");
      if(strong) strong.textContent=`${prefPct}%`;
      if(small) small.textContent=`${preferred.matched || 0}/${preferred.total || 0} covered`;
    }

    const panels = box.querySelectorAll(".jv-columns .jv-panel");
    if(panels[0]){
      const chips=panels[0].querySelector(".jv-chips");
      if(chips) chips.innerHTML=(result.matchedSkills||[]).slice(0,12).map(skill=>`<span class="jv-chip jv-match">${esc(skill)} · unified evidence</span>`).join("") || '<span class="jv-empty">No supporting evidence detected.</span>';
    }
    if(panels[1]){
      const chips=panels[1].querySelector(".jv-chips");
      if(chips) chips.innerHTML=(result.missingSkills||[]).slice(0,10).map(skill=>`<span class="jv-chip jv-missing">${esc(skill)}</span>`).join("") || '<span class="jv-empty">No major skill gaps detected.</span>';
    }

    const foot=box.querySelector(".jv-foot");
    if(foot) foot.textContent="Unified Evidence Engine v1.1 is the source of resume evidence for this Job Match result. Skills are counted only when supported by normalized resume evidence.";
    box.dataset.evidenceEngine="1.1.0";
    return true;
  }

  function watch(){
    if(!window[ENGINE]) return;
    if(refresh()) return;
    const observer=new MutationObserver(()=>refresh());
    const target=document.body;
    if(target) observer.observe(target,{childList:true,subtree:true});
    setTimeout(()=>observer.disconnect(),12000);
  }

  window.addEventListener("goResume:evidence-ready", watch);
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded",watch); else setTimeout(watch,300);
})();
