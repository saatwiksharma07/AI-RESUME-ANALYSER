import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// GO RESUME Career Intelligence API
// Role prediction + role-specific skill evidence.
const MODEL = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'ml/career_intelligence/model.json'), 'utf8'));
const ROLE_DATA = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'ml/career_intelligence/role_profiles.json'), 'utf8'));
const ROLES = ROLE_DATA.roles || {};
const SESSION_COOKIE = 'go_resume_session';
const TEMPERATURE = 10;

// Evidence equivalence prevents the model from penalizing a resume merely because
// it uses a practical equivalent instead of the exact wording in a role profile.
const ALIASES = {
  'rest api':['rest api','restful api','restful apis','api development','api development experience','fastapi','express','node.js'],
  'data structures':['data structures','data structure','dsa','data structures and algorithms'],
  algorithms:['algorithms','algorithm','dsa','data structures and algorithms','competitive programming'],
  testing:['testing','unit testing','integration testing','test automation','pytest','jest','mocha'],
  'ci cd':['ci/cd','ci cd','continuous integration','continuous deployment','github actions','gitlab ci','jenkins'],
  cloud:['cloud','cloud computing','aws','azure','gcp','google cloud','vercel','render','deployment'],
  'system design':['system design','software architecture','architecture design','scalable architecture'],
  apis:['apis','api','rest api','restful api','fastapi','express'],
  'model deployment':['model deployment','model serving','deployment','inference deployment','production deployment'],
  'model serving':['model serving','model deployment','inference serving','deployment'],
  'responsive design':['responsive design','responsive web design','mobile responsive','responsive ui'],
  'data visualization':['data visualization','data visualisation','charts','dashboards','visualization'],
  statistics:['statistics','statistical analysis','statistical methods'],
  'machine learning':['machine learning','ml','machine-learning'],
  'scikit-learn':['scikit-learn','sklearn'],
  'power bi':['power bi','powerbi'],
  'node.js':['node.js','nodejs','node'],
  'next.js':['next.js','nextjs','next'],
  postgresql:['postgresql','postgres','postgres db'],
  mongodb:['mongodb','mongo db','mongo'],
  javascript:['javascript','js'],
  typescript:['typescript','ts'],
  python:['python'], java:['java'], sql:['sql'], react:['react','react.js'],
  docker:['docker'], git:['git','github'], aws:['aws'], azure:['azure'],
  rag:['rag','retrieval augmented generation','retrieval-augmented generation'],
  llm:['llm','llms','large language model','large language models'],
  pytorch:['pytorch'], tensorflow:['tensorflow'], fastapi:['fastapi'],
  figma:['figma'], 'user research':['user research','user interviews','user testing'],
  prototyping:['prototyping','prototype','wireframe prototype'],
  'design systems':['design systems','design system'], typography:['typography'],
  accessibility:['accessibility','a11y'],
  'business analysis':['business analysis','business analyst','business case','case study'],
  requirements:['requirements','requirement gathering','requirements gathering','client requirements'],
  'process improvement':['process improvement','streamlined','streamlined process','automated the process','operating procedures'],
  'data analysis':['data analysis','data analytics','analyzed','analysis','analyst'],
  'financial analysis':['financial analysis','financial','finance','cashflow','cash flow','balance sheet','profitability','revenue'],
  strategy:['strategy','strategized','strategic','go-to-market','go to market','growth strategy'],
  'market research':['market research','market potential','primary and secondary research','secondary research'],
  'problem solving':['problem solving','problem-solving','case','restructured','solving'],
  communication:['communication','client facing','client-facing','public relations','publications','presentation','presentations'],
  'stakeholder management':['stakeholder','stakeholders','client','vendors','top management'],
  excel:['excel','ms office','microsoft excel'],
  'business intelligence':['business intelligence','power bi','powerbi','business insights'],
  analytics:['analytics','analysis','analyzed','forecasted','forecasting'],
  'product requirements':['product requirements','product features','product development'],
  'product strategy':['product strategy','go-to-market','go to market','product development'],
  'customer discovery':['customer sentiments','customer research','customer discovery'],
  kpi:['kpi','performance','growth','output'], consulting:['consulting','consultant','live case','case for','client-facing'],
  benchmarking:['benchmark','benchmarks','benchmarking'], 'growth strategy':['growth','growth potential','growth strategy'],
  'due diligence':['due diligence','research','analysis'],
  'project management':['project management','projects','team administration','managed','coordinated'],
  leadership:['led a team','vice-president','vice president','president','headed','co-founder','co founded'],
  'business development':['business development','entrepreneurial opportunities','partnerships','fundraising'],
  operations:['operations','operating procedures','team administration'], marketing:['marketing','marketing campaigns','campaigns'],
  campaigns:['campaign','campaigns'], 'human resources':['human resources','human resource','hr'],
  recruitment:['recruitment','hiring','talent acquisition'],
  culinary:['culinary','cooking','cook','chef'], 'food safety':['food safety','sanitation','haccp'],
  'kitchen operations':['kitchen operations','kitchen','restaurant operations'], 'food preparation':['food preparation'],
  hospitality:['hospitality','hotel','guest service','restaurant'], 'customer service':['customer service','guest service']
};

function normalize(v) { return String(v ?? '').toLowerCase().replace(/nodejs/g,'node.js').replace(/nextjs/g,'next.js').replace(/scikit learn/g,'scikit-learn').replace(/[^a-z0-9+#./%\-]+/g,' ').replace(/\s+/g,' ').trim(); }
function tokens(v) { return new Set((normalize(v).match(/[a-z][a-z0-9+#./%\-]*/g) || [])); }
function flatten(v, depth=0) { if (v == null || depth > 6) return ''; if (['string','number','boolean'].includes(typeof v)) return String(v); if (Array.isArray(v)) return v.map(x=>flatten(x,depth+1)).join(' '); if (typeof v==='object') return Object.entries(v).map(([k,x])=>`${k} ${flatten(x,depth+1)}`).join(' '); return ''; }
function present(skill, text, tokenSet) { const target=normalize(skill); if(!target) return false; if(text.includes(target)) return true; const aliases=ALIASES[String(skill).toLowerCase()]||[]; return aliases.some(a=>text.includes(normalize(a))) || (target.split(' ').length===1 && tokenSet.has(target)); }
function cookie(req,name) { const raw=req.headers.cookie||''; for(const p of raw.split(';')) { const [k,...rest]=p.trim().split('='); if(k===name) return decodeURIComponent(rest.join('=')); } return ''; }
async function authenticated(req) {
  const token=cookie(req,SESSION_COOKIE); const key=(process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||'').trim(); const base=(process.env.SUPABASE_URL||'').trim().replace(/\/rest\/v1\/?$/,'').replace(/\/$/,'');
  if(!token||!key||!base) return false;
  const hash=crypto.createHash('sha256').update(token).digest('hex');
  const q=new URLSearchParams({select:'user_id',token_hash:`eq.${hash}`,expires_at:`gt.${new Date().toISOString()}`,limit:'1'});
  const headers={apikey:key,Accept:'application/json'}; if(!key.startsWith('sb_secret_')) headers.Authorization=`Bearer ${key}`;
  try { const r=await fetch(`${base}/rest/v1/auth_sessions?${q}`,{headers}); if(!r.ok) return false; const rows=await r.json(); return Array.isArray(rows)&&!!rows[0]?.user_id; } catch { return false; }
}
function coverage(role,text) { const p=ROLES[role]||{}; const ts=tokens(text); const req=(p.required||[]).map(String); const pref=(p.preferred||[]).map(String); const mr=req.filter(s=>present(s,text,ts)); const mp=pref.filter(s=>present(s,text,ts)); return {matchedRequired:mr,missingRequired:req.filter(s=>!mr.includes(s)),matchedPreferred:mp,missingPreferred:pref.filter(s=>!mp.includes(s)),requiredCoverage:req.length?Math.round(mr.length/req.length*1000)/10:100,preferredCoverage:pref.length?Math.round(mp.length/pref.length*1000)/10:100}; }
function predictions(text) {
  const classes=MODEL.classes||[]; const priors=MODEL.class_priors||{}; const weights=MODEL.weights||{}; if(!classes.length||!Object.keys(weights).length) throw new Error('Career model asset is empty or malformed.');
  const ts=tokens(text); const scores={}; for(const role of classes){ let s=Math.log(Math.max(Number(priors[role]||0.0001),1e-12)); for(const t of ts) s+=Number(weights[role]?.[t]||0); scores[role]=s; }
  const max=Math.max(...Object.values(scores)); const raw={}; let sum=0; for(const role of classes){ raw[role]=Math.exp((scores[role]-max)/TEMPERATURE); sum+=raw[role]; }
  const ml={}; for(const role of classes) ml[role]=raw[role]/(sum||1);
  const evidence={}; for(const role of classes) evidence[role]=coverage(role,text);
  const blended={}; for(const role of classes) blended[role]=ml[role]*.65+(evidence[role].requiredCoverage/100)*.25+(evidence[role].preferredCoverage/100)*.10;
  const total=Object.values(blended).reduce((a,b)=>a+b,0)||1;
  return classes.map(role=>{ const e=evidence[role]; const fit=Math.round((e.requiredCoverage*.75+e.preferredCoverage*.25)*10)/10; return {role,confidence:Math.round(blended[role]/total*10000)/100,careerFit:fit,matchedSkills:[...e.matchedRequired,...e.matchedPreferred],missingSkills:e.missingRequired,recommendedSkills:[...e.missingRequired.slice(0,4),...e.missingPreferred.slice(0,2)],requiredCoverage:e.requiredCoverage,preferredCoverage:e.preferredCoverage,evidenceStrength:fit,fitBreakdown:{requiredWeight:75,preferredWeight:25,requiredCount:(ROLES[role]?.required||[]).length,preferredCount:(ROLES[role]?.preferred||[]).length}}; }).sort((a,b)=>b.confidence-a.confidence).slice(0,3);
}

export default async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method==='GET') return res.status(200).json({service:'GO RESUME Career Intelligence',model:MODEL.algorithm,modelVersion:MODEL.version,trainingDocuments:MODEL.training_documents,roles:MODEL.classes,roleProfileVersion:ROLE_DATA.version});
  if(req.method!=='POST') return res.status(405).json({error:'Method not allowed.'});
  try {
    if(!(await authenticated(req))) return res.status(401).json({error:'You must be signed in.'});
    const resume=req.body?.resume||{}; const text=flatten(resume); if(text.trim().length<20) return res.status(400).json({error:'Not enough resume information to predict a career role.'});
    const result=predictions(text); const top=result[0]; return res.status(200).json({model:MODEL.algorithm,modelVersion:MODEL.version,trainingDocuments:MODEL.training_documents,trainingRoles:MODEL.classes.length,predictions:result,topRole:top.role,careerFit:top.careerFit,skillGaps:top.missingSkills,method:'65% ML language match + 25% required-skill evidence + 10% preferred-skill evidence',fitMethod:'75% required-skill coverage + 25% preferred-skill coverage with practical skill equivalence'});
  } catch(err) { console.error('Career Intelligence error:',err); return res.status(500).json({error:'Career Intelligence prediction failed.',detail:process.env.NODE_ENV==='production'?'Model prediction runtime error.':String(err.message||err)}); }
}
