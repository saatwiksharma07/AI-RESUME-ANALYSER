// GO RESUME — Skill Gap Difficulty V1
// Adds transparent Easy / Medium / Hard learning-effort groups to missing job skills.
(function(){
  "use strict";

  const EASY = new Set(["html","css","git","github","rest api","testing","figma"]);
  const HARD = new Set(["c++","c#","kubernetes","machine learning","deep learning","generative ai","llm","rag","pytorch","tensorflow","scikit-learn","data structures","algorithms"]);

  function normalize(value){
    return String(value || "").toLowerCase().replace(/[^a-z0-9+#/]+/g," ").replace(/\s+/g," ").trim();
  }

  function difficulty(skill){
    const key=normalize(skill);
    if(HARD.has(key)) return "Hard";
    if(EASY.has(key)) return "Easy";
    return "Medium";
  }

  function escapeHtml(value){
    return String(value || "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/\x27/g,"&#039;");
  }

  function style(){
    if(document.getElementById("goResumeDifficultyStyles")) return;
    const s=document.createElement("style");
    s.id="goResumeDifficultyStyles";
    s.textContent=".go-gap-difficulty{width:100%;margin:4px 0 10px}.go-gap-difficulty-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:7px;font-size:10px;text-transform:uppercase;letter-spacing:.08em;opacity:.62}.go-gap-difficulty-items{display:flex;flex-wrap:wrap;gap:7px}.go-gap-skill{padding:7px 9px;border-radius:999px;background:rgba(255,100,100,.08);border:1px solid rgba(255,100,100,.18);font-size:10px}.go-gap-skill small{display:block;margin-top:2px;font-size:8px;opacity:.58;letter-spacing:.05em}.go-gap-easy .go-gap-skill{border-color:rgba(80,210,150,.24)}.go-gap-medium .go-gap-skill{border-color:rgba(255,190,80,.24)}.go-gap-hard .go-gap-skill{border-color:rgba(255,100,100,.24)}";
    document.head.appendChild(s);
  }

  function render(){
    const result=window.latestJobMatchResult;
    const box=document.getElementById("jobMatchV2");
    if(!box || !result || !Array.isArray(result.missingSkills)) return false;
    const panels=box.querySelectorAll(".jv-columns .jv-panel");
    const target=panels[1] && panels[1].querySelector(".jv-chips");
    if(!target) return false;
    const groups=["Easy","Medium","Hard"].map(level=>({level,items:result.missingSkills.filter(skill=>difficulty(skill)===level).slice(0,10)})).filter(group=>group.items.length);
    target.innerHTML=groups.map(group=>{
      const key=group.level.toLowerCase();
      const items=group.items.map(skill=>"<span class=\"go-gap-skill\">"+escapeHtml(skill)+"<small>"+group.level+"</small></span>").join("");
      return "<div class=\"go-gap-difficulty go-gap-"+key+"\"><div class=\"go-gap-difficulty-head\"><strong>"+group.level+"</strong><span>"+group.items.length+" gap"+(group.items.length===1?"":"s")+"</span></div><div class=\"go-gap-difficulty-items\">"+items+"</div></div>";
    }).join("") || "<span class=\"jv-empty\">No major skill gaps detected.</span>";
    style();
    return true;
  }

  function watch(){
    render();
    window.setTimeout(render,300);
    window.setTimeout(render,1000);
    window.setTimeout(render,2000);
  }

  window.addEventListener("goResume:evidence-ready",watch);
  window.addEventListener("goResume:analysis-complete",watch);
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",watch); else watch();
  const observer=new MutationObserver(function(){ if(document.getElementById("jobMatchV2")) render(); });
  observer.observe(document.body,{childList:true,subtree:true});
})();