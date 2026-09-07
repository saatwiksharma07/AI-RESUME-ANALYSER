// ============================================
// GO RESUME — GITHUB PROJECT IDENTITY GUARD V4
// ============================================
// The main GitHub analyzer correctly verifies skills, but project identity can
// fail when a resume uses a product name/acronym that differs slightly from
// the repository slug (for example SANA -> sanaa). This guard adds a second,
// conservative identity pass after the V12.1 analyzer finishes.
// It never invents evidence: a project is counted only when the candidate's
// own public repository has a strong name/identity match.
// ============================================
(function installGitHubProjectIdentityGuard(){
"use strict";
if(window.__goResumeGitHubProjectIdentityGuardInstalled)return;
window.__goResumeGitHubProjectIdentityGuardInstalled=true;
const API="https://api.github.com";
const VERSION="4.0.0";

function norm(v){return String(v||"").toLowerCase().replace(/[^a-z0-9]+/g," ").replace(/\s+/g," ").trim();}
function compact(v){return norm(v).replace(/\s+/g,"");}
function projectNames(p){
  const raw=typeof p==="string"?p:(p?.title||p?.name||p?.projectName||"");
  const cleaned=String(raw).replace(/\s*(?:[-–—|:]\s*)?(?:live\s+demo|github)\s*$/i,"").trim();
  const first=cleaned.split(/\s*[-–—|:]\s*/)[0].trim();
  const out=[cleaned,first].map(compact).filter(x=>x.length>=3);
  return [...new Set(out)];
}
function repoName(r){return compact(r?.name||"");}
function editDistance(a,b){
  if(a===b)return 0;
  if(!a||!b)return Math.max(a.length,b.length);
  if(Math.abs(a.length-b.length)>3)return 99;
  const prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){
    const cur=[i];
    for(let j=1;j<=b.length;j++)cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
    for(let j=0;j<cur.length;j++)prev[j]=cur[j];
  }
  return prev[b.length];
}
function identityScore(project,repo){
  const names=projectNames(project),rn=repoName(repo); if(!rn)return{score:0,reason:""};
  let best={score:0,reason:""};
  for(const pn of names){
    if(pn===rn)return{score:100,reason:"Exact project/repository name match"};
    if(pn.length>=4&&rn.length>=4&&(pn.includes(rn)||rn.includes(pn))&&Math.abs(pn.length-rn.length)<=2){
      best=Math.max(best.score,88)===best.score?best:{score:88,reason:"Strong project/repository identity match"};
    }
    const d=editDistance(pn,rn);
    const limit=pn.length>=7?2:1;
    if(pn.length>=4&&d<=limit&&Math.min(pn.length,rn.length)>=4){
      if(d===1||Math.abs(pn.length-rn.length)<=1)best=best.score>=92?best:{score:92,reason:"Near-exact project/repository name match"};
    }
  }
  return best;
}
function usernameFromUrl(v){const m=String(v||"").match(/github\.com\/([^/?#]+)/i);return m?m[1]:String(v||"").replace(/^@/,"").split("/")[0];}
function projectGithub(p){return typeof p==="object"?String(p?.github||p?.githubUrl||p?.repository||p?.repo||"").trim():"";}
function hasMatch(result,title){return (result.projectMatches||[]).some(m=>compact(m?.projectTitle)===compact(title));}
async function fetchRepos(username){
  const r=await fetch(API+"/users/"+encodeURIComponent(username)+"/repos?per_page=100&sort=updated",{headers:{Accept:"application/vnd.github+json"}});
  if(!r.ok)throw new Error("GitHub project identity request returned "+r.status);
  const data=await r.json();
  return Array.isArray(data)?data.filter(x=>!x?.fork&&!x?.archived):[];
}
async function patchResult(result,context){
  if(!result||result.__projectIdentityGuardV4)return result;
  result.__projectIdentityGuardV4=true;
  const projects=Array.isArray(context?.projects)?context.projects:[];
  if(!projects.length||!result?.available||!result?.verified)return result;
  const username=result?.metrics?.username||usernameFromUrl(context?.github||"");
  if(!username)return result;
  let repos=[];
  try{repos=await fetchRepos(username);}catch(_){return result;}
  const used=new Set((result.projectMatches||[]).map(m=>String(m?.repository||"").toLowerCase()));
  const matches=Array.isArray(result.projectMatches)?result.projectMatches.slice():[];
  const privateProjects=Array.isArray(result.privateResumeProjects)?result.privateResumeProjects.slice():[];
  for(const project of projects){
    const title=typeof project==="string"?project:(project?.title||project?.name||project?.projectName||"");
    if(!title||hasMatch(result,title))continue;
    const githubUrl=projectGithub(project);
    const explicitKey=githubUrl.match(/github\.com\/([^/?#]+)\/([^/?#]+)/i);
    if(explicitKey){
      const key=(explicitKey[1]+"/"+explicitKey[2]).toLowerCase().replace(/\.git$/i,"");
      const exact=repos.find(r=>String(r?.full_name||"").toLowerCase()===key);
      if(exact&&!used.has(exact.name.toLowerCase())){
        matches.push({projectTitle:title,repository:exact.name,repositoryUrl:exact.html_url||"",confidence:100,reason:"Exact GitHub URL match",reasons:["The GitHub URL in the resume points directly to this public repository."],visibility:"public",verified:true});
        used.add(exact.name.toLowerCase());
        continue;
      }
      if(!exact&&!privateProjects.some(p=>compact(p?.name)===compact(title)))privateProjects.push({name:title,githubUrl,status:"private_or_unavailable",message:"The linked repository is not publicly accessible. It was not penalized."});
    }
    let best=null;
    for(const repo of repos){
      if(used.has(String(repo?.name||"").toLowerCase()))continue;
      const s=identityScore(project,repo);
      if(!best||s.score>best.score)best={repo,score:s.score,reason:s.reason};
    }
    if(best&&best.score>=88){
      matches.push({projectTitle:title,repository:best.repo.name,repositoryUrl:best.repo.html_url||"",confidence:best.score,reason:best.reason,reasons:[best.reason],visibility:"public",verified:true});
      used.add(String(best.repo.name||"").toLowerCase());
    }
  }
  result.projectMatches=matches;
  result.privateResumeProjects=privateProjects;
  result.metrics=result.metrics||{};
  const verified=matches.filter(m=>Number(m?.confidence)>=80).length;
  result.metrics.verifiedProjects=verified;
  result.metrics.matchedResumeProjects=verified;
  result.metrics.matchingResumeProjects=verified;
  result.metrics.privateResumeProjects=privateProjects.length;
  const skills=Number(result.metrics?.verifiedSkills||result.metrics?.matchingResumeSkills||0);
  const skillEvidence=skills?Math.min(1,skills/10):0;
  const projectEvidence=projects.length?Math.min(1,verified/projects.length):0;
  result.score=Math.max(1,Math.min(3,Math.round(1+skillEvidence+projectEvidence)));
  if(verified&&!result.strengths.includes(verified+" resume project(s) matched to public GitHub"))result.strengths.push(verified+" resume project(s) matched to public GitHub");
  result.feedback=result.feedback||[];
  if(verified)result.feedback=[verified+" resume project(s) were verified on GitHub.",...result.feedback.filter(x=>!/^No strong GitHub project matches/.test(String(x)))];
  return result;
}

function waitAndPatch(){
  if(window.__goResumeGitHubProjectIdentityGuardPatched)return;
  let tries=0;
  const timer=setInterval(()=>{
    tries++;
    if(typeof window.analyzeGitHubProfileV11==="function"&&window.GO_RESUME_GITHUB_ANALYZER_VERSION==="12.1.0"){
      clearInterval(timer);
      const original=window.analyzeGitHubProfileV11;
      if(original.__projectIdentityGuardV4)return;
      async function wrapped(url,context){
        const result=await original(url,context);
        return patchResult(result,context);
      }
      wrapped.__projectIdentityGuardV4=true;
      window.analyzeGitHubProfileV11=wrapped;
      window.__goResumeGitHubProjectIdentityGuardPatched=true;
      console.log("GO RESUME GitHub project identity guard V4: SANA-style slug mismatches fixed.");
    }
    if(tries>80)clearInterval(timer);
  },100);
}
waitAndPatch();
console.log("GO RESUME GitHub project identity guard V4 loaded.");
})();