// GO RESUME — GitHub Evidence Analyzer V8
(function(){
const norm=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/\s+/g,' ').trim();
const STOP=new Set(['the','and','for','with','from','project','application','app','platform','website','web','system','using','built','based','ai','powered']);
const toks=v=>norm(v).split(/\s+/).filter(x=>x.length>=3&&!STOP.has(x));
const tokenSet=v=>new Set(toks(v));
const overlap=(a,b)=>{const A=tokenSet(a),B=tokenSet(b);if(!A.size||!B.size)return 0;let n=0;A.forEach(x=>B.has(x)&&n++);return n/Math.max(1,Math.min(A.size,B.size));};
const username=v=>{const m=String(v||'').match(/github\.com\/([A-Za-z0-9-]+)/i);return m?m[1]:''};
const firstMeaningful=v=>toks(v)[0]||'';
const GENERIC=new Set(['test','testing','demo','practice','practise','hello','hello world','assignment','assignments','temp','temporary','sample','samples','learning','learn','college','college project','portfolio assets','config','configs','dotfiles','dotfile','starter','template']);
const genericRepo=n=>{const x=norm(n);return GENERIC.has(x)||[...GENERIC].some(g=>x===g||x.startsWith(g+' '));};
async function json(url){const r=await fetch(url,{headers:{Accept:'application/vnd.github+json'}});if(!r.ok)throw new Error(`GitHub request failed (${r.status})`);return r.json()}
function projectConfidence(project,repo){
 const pName=typeof project==='string'?project:(project?.name||project?.title||'');
 const pText=typeof project==='string'?project:[project?.name,project?.title,project?.description,project?.technologies,project?.techStack,project?.highlights].flat().join(' ');
 const rText=[repo.name,repo.description,repo.language,...(repo.topics||[])].join(' ');
 const pn=norm(pName),rn=norm(repo.name), pFirst=firstMeaningful(pName), rFirst=firstMeaningful(repo.name);
 const exact=Boolean(pn&&rn&&pn===rn);
 const containment=Boolean(pn&&rn&&(pn.includes(rn)||rn.includes(pn)));
 const nameOverlap=overlap(pName,repo.name);
 const textOverlap=overlap(pText,rText);
 const techOverlap=overlap([project?.technologies,project?.techStack].flat().join(' '),[repo.language,...(repo.topics||[])].join(' '));
 let confidence=0;
 if(exact) confidence=98;
 else if(containment) confidence=88;
 else if(pFirst&&rFirst&&pFirst===rFirst) confidence=80;
 else confidence=Math.round(nameOverlap*60+textOverlap*25+techOverlap*15);
 if(confidence<80 && nameOverlap>=0.5) confidence=Math.max(confidence,65);
 return Math.min(100,confidence);
}
function repoRelevance(repo,resumeSkills){
 const text=[repo.name,repo.description,repo.language,...(repo.topics||[])].join(' ');
 const skillHits=resumeSkills.filter(s=>overlap(s,text)>=0.5).length;
 const skillRatio=resumeSkills.length?skillHits/Math.min(12,resumeSkills.length):0;
 const desc=String(repo.description||'').trim();
 const hasTech=Boolean(repo.language)||(Array.isArray(repo.topics)&&repo.topics.length>0);
 const meaningfulName=!genericRepo(repo.name);
 const active=Boolean(repo.updated_at);
 let score=skillRatio*0.65+(desc?0.15:0)+(hasTech?0.12:0)+(Number(repo.stargazers_count)>0?0.05:0)+(active?0.03:0);
 if(!meaningfulName) score*=0.25;
 return {score,skillHits};
}
window.analyzeGitHubProfileV7=async function(githubUrl,resume){
 const u=username(githubUrl||resume?.github);
 if(!u)return{available:false,verified:false,applicable:true,score:0,maxScore:3,feedback:['No public GitHub profile was found in the resume.'],strengths:[],metrics:{},projectMatches:[],githubOnlyProjects:[]};
 const [user,repos]=await Promise.all([json(`https://api.github.com/users/${encodeURIComponent(u)}`),json(`https://api.github.com/users/${encodeURIComponent(u)}/repos?per_page=100&sort=updated`)]);
 const publicRepos=(Array.isArray(repos)?repos:[]).filter(r=>!r.fork&&!r.archived);
 const projects=Array.isArray(resume?.projects)?resume.projects:[];
 const skills=Array.isArray(resume?.skills)?resume.skills:[];
 const matches=projects.map(p=>{
   let best=null;
   publicRepos.forEach(r=>{const confidence=projectConfidence(p,r);if(!best||confidence>best.confidence)best={resumeProject:typeof p==='string'?p:(p?.name||p?.title||''),repository:r.name,url:r.html_url,confidence,reason:confidence>=80?'Strong project identity/name evidence':confidence>=55?'Partial project similarity':'Weak similarity'};});
   return best;
 }).filter(Boolean);
 const matchedRepos=new Set(matches.filter(x=>x.confidence>=55).map(x=>x.repository));
 const only=publicRepos.map(r=>({...r,_relevance:repoRelevance(r,skills)}))
   .filter(r=>!matchedRepos.has(r.name)&&r._relevance.score>=0.18)
   .sort((a,b)=>b._relevance.score-a._relevance.score||Number(b.stargazers_count||0)-Number(a.stargazers_count||0))
   .slice(0,8)
   .map(r=>({name:r.name,url:r.html_url,description:r.description||'',language:r.language||'',topics:Array.isArray(r.topics)?r.topics:[],stars:r.stargazers_count||0,updatedAt:r.updated_at,relevance:Math.round(r._relevance.score*100),skillHits:r._relevance.skillHits}));
 const repoText=publicRepos.map(r=>[r.name,r.description,r.language,...(r.topics||[])].join(' ')).join(' ');
 const verifiedSkills=[...new Set(skills.filter(s=>overlap(s,repoText)>=0.5))];
 const strong=matches.filter(x=>x.confidence>=80);
 const projectEvidence=projects.length?Math.min(1,strong.length/Math.max(1,projects.length)):Math.min(1,only.length/3);
 const skillEvidence=skills.length?Math.min(1,verifiedSkills.length/Math.max(1,Math.min(10,skills.length))):0;
 const score=Math.max(0,Math.min(3,Math.round(1+skillEvidence+projectEvidence)));
 return{available:true,verified:true,applicable:true,score,maxScore:3,metrics:{username:user.login,publicRepos:publicRepos.length,followers:user.followers||0,following:user.following||0,verifiedSkills:verifiedSkills.length,verifiedProjects:strong.length,githubOnlyProjects:only.length},verifiedSkills,projectMatches:matches,githubOnlyProjects:only,strengths:['Public GitHub account verified',strong.length?`${strong.length} resume project(s) matched to GitHub`:null,only.length?`${only.length} relevant GitHub project(s) found outside the resume`:null,verifiedSkills.length?`${verifiedSkills.length} resume skill(s) supported by GitHub evidence`:null].filter(Boolean),feedback:[only.length?`${only.length} relevant GitHub project(s) were found outside the resume project list.`:(projects.length&&!strong.length?'No strong GitHub matches were found for the projects listed in the resume.':'')].filter(Boolean)}};
};
})();
