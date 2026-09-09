// GO RESUME — Job Match Intelligence V2
// Adds an explainable second layer on top of the existing V8 matcher.
// It does not replace the established score; it explains fit using resume evidence.
(function () {
  "use strict";

  const SKILL_ALIASES = {
    "javascript":["javascript","js","ecmascript"],"typescript":["typescript","ts"],"node.js":["node.js","nodejs","node js"],
    "next.js":["next.js","nextjs","next js"],"react":["react","reactjs","react.js"],"rest api":["rest api","restful api","restful apis"],
    "machine learning":["machine learning","machine-learning","ml"],"generative ai":["generative ai","generative artificial intelligence"],
    "scikit-learn":["scikit-learn","scikit learn"],"postgresql":["postgresql","postgres"],"mongodb":["mongodb","mongo db"],
    "kubernetes":["kubernetes","k8s"],"aws":["aws","amazon web services"],"azure":["azure","microsoft azure"],
    "gcp":["gcp","google cloud","google cloud platform"],"c++":["c++","cpp"],"c#":["c#","c sharp"],"go":["go","golang"],
    "data structures":["data structures","data structure","dsa"],"algorithms":["algorithms","algorithm","dsa"],"ci/cd":["ci/cd","cicd","continuous integration","continuous delivery","github actions","jenkins"]
  };
  const SOFT = ["communication","leadership","teamwork","collaboration","problem solving","analytical","adaptability","time management","presentation"];
  const norm = v => String(v || "").toLowerCase().replace(/[^a-z0-9+#/]+/g," ").replace(/\s+/g," ").trim();
  const arr = v => Array.isArray(v) ? v : (v ? [v] : []);
  function objText(v) {
    if (typeof v === "string" || typeof v === "number") return String(v);
    if (!v || typeof v !== "object") return "";
    return [v.title,v.name,v.role,v.position,v.company,v.organization,v.degree,v.institution,v.field,v.description,v.summary,v.technologies,v.skills,v.bullets,v.achievements,v.date,v.dates,v.duration].flatMap(x=>Array.isArray(x)?x:[x]).filter(Boolean).join(" ");
  }
  function corpus(r, keys) { return keys.flatMap(k=>arr(r?.[k])).map(objText).filter(Boolean).join(" "); }
  function has(source, alias) {
    const s = norm(source), a = norm(alias); if (!a) return false;
    if (a === "go") return /(^|\s)(go|golang)(\s|$)/i.test(String(source||""));
    if (a === "c++") return /(^|[^a-z0-9])c\s*\+\s*\+([^a-z0-9]|$)/i.test(String(source||""));
    if (a === "c#") return /(^|[^a-z0-9])c\s*#([^a-z0-9]|$)/i.test(String(source||""));
    return (" " + s + " ").includes(" " + a + " ");
  }
  function hit(source, name) { return (SKILL_ALIASES[name] || [name]).some(a=>has(source,a)); }
  function getResume() {
    const live = window.resumeData && typeof window.resumeData === "object" ? window.resumeData : {};
    const captured = window.getCapturedResumeForJobMatch ? window.getCapturedResumeForJobMatch() : {};
    return Object.assign({}, captured, live);
  }
  function evidence(name, r) {
    const skills=corpus(r,["skills"]), exp=corpus(r,["experience"]), projects=corpus(r,["projects"]), full=[skills,exp,projects,corpus(r,["education","certifications","achievements"])].join(" ");
    if (hit(exp,name) || hit(projects,name)) return "demonstrated";
    if (hit(skills,name) || hit(full,name)) return "mentioned";
    return "missing";
  }
  function getResult() { return window.latestJobMatchResult || null; }
  function input() { return document.getElementById("jobDescriptionInput"); }
  function skillsFromResult(result) {
    return arr(result?.technologies).map(x=>typeof x === "string" ? {name:x,priority:"neutral"} : x).filter(x=>x?.name);
  }
  function years(r) {
    const t=corpus(r,["experience"]), direct=[...t.matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)/gi)].map(x=>Number(x[1]));
    if(direct.length)return Math.max(...direct);
    let months=0;
    arr(r?.experience).forEach(x=>{const s=objText(x),y=s.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/i),m=s.match(/(\d+)\s*(?:months?|mos?)/i);if(y)months+=Number(y[1])*12;else if(m)months+=Number(m[1]);});
    return months?Math.round(months/12*10)/10:null;
  }
  function extractYears(jd) {
    const a=[...String(jd||"").matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*(?:years?|yrs?)(?:\s+of)?\s+(?:relevant\s+|professional\s+|industry\s+)?experience/gi)].map(x=>Number(x[1]));
    return a.length?Math.max(...a):null;
  }
  function coverage(items, r) {
    if(!items.length)return {score:100,matched:[],missing:[],demonstrated:0,mentioned:0};
    const out=items.map(x=>Object.assign({},x,{evidence:evidence(x.name,r)}));
    const weights={required:1,preferred:.65,neutral:.5}; let total=0,got=0;
    out.forEach(x=>{const w=weights[x.priority]||.5;total+=w;if(x.evidence==="demonstrated")got+=w;else if(x.evidence==="mentioned")got+=w*.65;});
    return {score:total?Math.round(got/total*100):0,matched:out.filter(x=>x.evidence!=="missing"),missing:out.filter(x=>x.evidence==="missing"),demonstrated:out.filter(x=>x.evidence==="demonstrated").length,mentioned:out.filter(x=>x.evidence==="mentioned").length};
  }
  function seniority(r,jd) {
    const required=extractYears(jd), actual=years(r);
    if(required==null)return {required:null,actual,score:100,label:"No explicit experience requirement"};
    if(actual==null)return {required,actual,score:45,label:`JD asks for ${required}+ years; resume duration is not explicit`};
    if(actual>=required)return {required,actual,score:100,label:`Meets the ${required}+ year requirement`};
    const ratio=Math.max(0,actual/required);return {required,actual,score:Math.round(ratio*100),label:`About ${Math.max(0,Math.round((required-actual)*10)/10)} year(s) below the stated requirement`};
  }
  function keywordFit(jd,r) {
    const words=norm(jd).split(" ").filter(w=>w.length>=5&&!/^(about|these|their|there|which|where|using|will|with|from|that|this|have|must|should|candidate|experience|responsibilities|requirements|preferred)$/.test(w));
    const freq={};words.forEach(w=>freq[w]=(freq[w]||0)+1);
    const top=Object.keys(freq).sort((a,b)=>freq[b]-freq[a]).slice(0,18), source=[r.summary,corpus(r,["experience","projects","skills","education","achievements"])].join(" ");
    const matched=top.filter(w=>has(source,w));return {score:top.length?Math.round(matched.length/top.length*100):50,matched,top};
  }
  function roleAlignment(jd,r) {
    const jt=norm(jd), rt=norm([r.summary,corpus(r,["experience","projects","skills"])].join(" "));
    const roleTerms=["software engineer","software developer","frontend","backend","full stack","machine learning engineer","data scientist","data analyst","ai engineer","devops","product manager","business analyst","designer","ui ux"];
    const jobRoles=roleTerms.filter(x=>jt.includes(x)); if(!jobRoles.length)return 60;
    return Math.round(jobRoles.reduce((s,x)=>s+(rt.includes(x)?100:0),0)/jobRoles.length);
  }
  function render() {
    const result=getResult(), el=input(); if(!result||!el||!String(el.value||"").trim())return;
    const r=getResume(), items=skillsFromResult(result), req=coverage(items.filter(x=>x.priority==="required"),r), pref=coverage(items.filter(x=>x.priority==="preferred"),r), all=coverage(items,r), senior=seniority(r,el.value), kw=keywordFit(el.value,r), role=roleAlignment(el.value,r);
    const required=items.filter(x=>x.priority==="required"), preferred=items.filter(x=>x.priority==="preferred");
    const skillScore=Math.round(req.score*.6+pref.score*.25+(all.score*.15));
    const final=Math.round(skillScore*.55+senior.score*.15+kw.score*.15+role*.15);
    const missing=all.missing.slice(0,8).map(x=>`<span class="jv2-chip jv2-missing">${escape(x.name)}</span>`).join("");
    const matched=all.matched.slice(0,8).map(x=>`<span class="jv2-chip jv2-match">${escape(x.name)} · ${x.evidence}</span>`).join("");
    const panel=document.getElementById("jobMatchV2"); if(panel)panel.remove();
    const box=document.createElement("section");box.id="jobMatchV2";box.innerHTML=`<div class="jv2-head"><div><div class="jv2-kicker">✦ JOB MATCH INTELLIGENCE V2</div><h2>How strong is your fit for this job?</h2><p>Evidence-aware matching separates skills you merely list from skills demonstrated in experience and projects.</p></div><div class="jv2-score"><strong>${final}%</strong><span>Intelligence Match</span></div></div><div class="jv2-grid"><div class="jv2-card"><b>Required skills</b><strong>${req.score}%</strong><small>${req.matched.length}/${required.length} covered · ${req.demonstrated} demonstrated</small></div><div class="jv2-card"><b>Preferred skills</b><strong>${pref.score}%</strong><small>${pref.matched.length}/${preferred.length} covered</small></div><div class="jv2-card"><b>Experience fit</b><strong>${senior.score}%</strong><small>${escape(senior.label)}</small></div><div class="jv2-card"><b>JD language fit</b><strong>${kw.score}%</strong><small>${kw.matched.length}/${kw.top.length} recurring terms supported</small></div></div><div class="jv2-columns"><div class="jv2-panel"><h3>✓ Evidence already working for you</h3><div class="jv2-chips">${matched||'<span class="jv2-empty">No detected skill has supporting evidence yet.</span>'}</div></div><div class="jv2-panel"><h3>⚠ Skills to close</h3><div class="jv2-chips">${missing||'<span class="jv2-empty">No major skill gaps detected.</span>'}</div></div></div><div class="jv2-panel"><h3>🎯 What to change before applying</h3><ul>${recommendations(result,r,el.value,req,pref,senior,kw)}</ul></div><div class="jv2-foot">This intelligence score is an explainable fit estimate, not a hiring probability. Missing evidence is different from missing ability.</div>`;
    const target=document.getElementById("jobMatchResult");if(target?.parentNode)target.parentNode.appendChild(box);else document.body.appendChild(box);
  }
  function recommendations(result,r,jd,req,pref,senior,kw){
    const out=[];const all=skillsFromResult(result);const missing=all.filter(x=>evidence(x.name,r)==="missing");
    if(missing.length)out.push(`Prioritize <b>${escape(missing.slice(0,4).map(x=>x.name).join(", "))}</b> only if you genuinely have or can develop those skills; do not keyword-stuff the resume.`);
    const exp=corpus(r,["experience"]);if(!/\b\d+(?:\.\d+)?\s*(?:%|x|users?|clients?|customers?|projects?|months?|years?)\b/i.test(exp))out.push("Add measurable outcomes to the strongest experience bullets where the evidence is real.");
    if(senior.required!=null&&senior.score<100)out.push(`Address the experience gap honestly: the JD states ${senior.required}+ years, while the resume provides ${senior.actual==null?"no explicit duration":senior.actual+" year(s)"}.`);
    if(req.score<80)out.push("Move demonstrated required skills into the relevant experience/project bullets so recruiters can see proof, not just a Skills-section mention.");
    if(pref.score<70)out.push("If you genuinely have preferred skills, surface them in project or experience evidence rather than adding them only as keywords.");
    if(kw.score<60)out.push("Mirror the job's legitimate terminology where it accurately describes your existing work; this improves recruiter and ATS alignment without inventing experience.");
    if(!out.length)out.push("Your resume has strong evidence alignment. Keep the application targeted and tailor the summary to the role before submitting.");
    return out.slice(0,6).join("").replace(/(<\/li>)/g,"$1").split("\n").map(x=>`<li>${x}</li>`).join("");
  }
  function escape(v){return String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\"/g,"&quot;").replace(/'/g,"&#039;");}
  function styles(){if(document.getElementById("jobMatchV2Styles"))return;const s=document.createElement("style");s.id="jobMatchV2Styles";s.textContent=`#jobMatchV2{width:min(1180px,calc(100% - 40px));margin:22px auto 70px;padding:26px;border:1px solid rgba(124,92,255,.25);border-radius:24px;background:linear-gradient(145deg,rgba(18,25,48,.97),rgba(10,16,30,.97));color:#fff;font-family:inherit;box-shadow:0 24px 80px rgba(0,0,0,.24)}#jobMatchV2 h2{margin:5px 0 6px;font-size:25px}.jv2-head{display:flex;justify-content:space-between;gap:20px;align-items:center}.jv2-kicker{font-size:10px;letter-spacing:.18em;color:#9eb4ff}.jv2-head p{margin:0;opacity:.58;font-size:12px;line-height:1.5}.jv2-score{min-width:145px;text-align:center;padding:15px;border-radius:18px;background:rgba(95,140,255,.09);border:1px solid rgba(143,164,255,.2)}.jv2-score strong{display:block;font-size:38px}.jv2-score span{font-size:11px;opacity:.6}.jv2-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:20px}.jv2-card,.jv2-panel{border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.035);border-radius:15px}.jv2-card{padding:15px}.jv2-card b{display:block;font-size:12px;opacity:.72}.jv2-card strong{display:block;font-size:25px;margin:5px 0}.jv2-card small{display:block;font-size:10px;opacity:.52;line-height:1.4}.jv2-columns{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}.jv2-panel{padding:17px;margin-top:12px}.jv2-panel h3{margin:0 0 12px;font-size:14px}.jv2-chips{display:flex;flex-wrap:wrap;gap:7px}.jv2-chip{display:inline-flex;padding:6px 9px;border-radius:999px;font-size:10px}.jv2-match{background:rgba(75,210,140,.08);border:1px solid rgba(75,210,140,.15);color:#a5edca}.jv2-missing{background:rgba(251,191,36,.07);border:1px solid rgba(251,191,36,.14);color:#f5d68d}.jv2-empty{font-size:11px;opacity:.5}.jv2-panel ul{margin:0;padding-left:18px}.jv2-panel li{font-size:12px;line-height:1.55;opacity:.78;margin:7px 0}.jv2-foot{margin-top:15px;padding-top:12px;border-top:1px solid rgba(255,255,255,.07);font-size:10px;opacity:.42}@media(max-width:800px){.jv2-head{align-items:flex-start;flex-direction:column}.jv2-score{width:100%}.jv2-grid{grid-template-columns:repeat(2,1fr)}.jv2-columns{grid-template-columns:1fr}}@media(max-width:520px){#jobMatchV2{width:calc(100% - 24px);padding:19px}.jv2-grid{grid-template-columns:1fr}}`;document.head.appendChild(s)}
  styles();
  function install(){const btn=document.getElementById("jobMatchBtn");if(btn&&!btn.dataset.v2Bound){btn.dataset.v2Bound="true";btn.addEventListener("click",()=>setTimeout(render,220))}setTimeout(render,700)}
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",install);else install();
})();
