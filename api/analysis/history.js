// GO RESUME — persistent analysis history API
// Stores compact report snapshots for the authenticated user.
// Raw resume text/files are never persisted by this endpoint.

const { json, supabase, getCurrentUser, isSameOriginRequest } = require("../_auth");
const MAX_BODY_BYTES = 1024 * 1024;

function requestBodyBytes(req) {
  if (typeof req.body === "string") return Buffer.byteLength(req.body, "utf8");
  if (req.body === undefined || req.body === null) return 0;
  try { return Buffer.byteLength(JSON.stringify(req.body), "utf8"); }
  catch (_) { return MAX_BODY_BYTES + 1; }
}

function methodNotAllowed(res) { res.setHeader("Allow", "GET, POST, DELETE"); return json(res, 405, { error: "Method not allowed." }); }
function clampScore(value) { if (value === null || value === undefined || value === "") return null; const number = Number(value); if (!Number.isFinite(number)) return null; return Math.max(0, Math.min(100, Math.round(number))); }
function safeFileName(value) { const name = String(value || "Resume.pdf").trim().replace(/[\\/:*?\"<>|]+/g, "-"); return name.slice(0, 255) || "Resume.pdf"; }
function compactJobMatch(value) {
  const source = value && typeof value === "object" ? value : null; if (!source) return null;
  return { score:clampScore(source.score), intelligenceMatchScore:clampScore(source.intelligenceMatchScore), evidenceMatchScore:clampScore(source.evidenceMatchScore ?? source.evidenceAwareScore ?? source.score), jobTitle:String(source.jobTitle||source.title||"Target Job").slice(0,160), requiredSkills:Array.isArray(source.requiredSkills)?source.requiredSkills.slice(0,30):[], preferredSkills:Array.isArray(source.preferredSkills)?source.preferredSkills.slice(0,30):[], matchedSkills:Array.isArray(source.matchedSkills)?source.matchedSkills.slice(0,30):[], missingSkills:Array.isArray(source.missingSkills)?source.missingSkills.slice(0,30):[], recommendations:Array.isArray(source.recommendations)?source.recommendations.slice(0,10):[], breakdown:source.breakdown&&typeof source.breakdown==="object"?source.breakdown:null };
}
function compactReport(body) {
  const source=body&&typeof body.report==="object"?body.report:{}; const resume=source.resumeScoreResult||{}; const career=source.careerProfileResult||{}; const github=source.githubAnalysis||null; const metrics=github?.metrics||{};
  return {
    resumeSections:resume.sections||{}, resumeSectionMax:resume.sectionMax||{}, resumeFeedback:Array.isArray(resume.feedback)?resume.feedback.slice(0,12):[],
    careerSections:source.careerSections||career.sections||{}, careerSectionMax:source.careerSectionMax||career.sectionMax||{}, careerGrade:String(source.careerProfileGrade||career.grade||source.grade||"").slice(0,20), careerStatus:String(source.careerStatus||career.status||"").slice(0,60),
    feedback:Array.isArray(source.feedback)?source.feedback.slice(0,12):[], strengths:Array.isArray(source.strengths)?source.strengths.slice(0,8):[], priorities:Array.isArray(source.priorities)?source.priorities.slice(0,8):[],
    github:github?{available:Boolean(github.available),verified:github.verified!==false,metrics:{publicRepos:Number(metrics.publicRepos)||0,followers:Number(metrics.followers)||0,totalStars:Number(metrics.totalStars)||0,readmeCoverage:clampScore(metrics.readmeCoverage)||0,matchedResumeProjects:Number(metrics.matchedResumeProjects)||0,matchingResumeSkills:Number(metrics.matchingResumeSkills)||0}}:null,
    jobMatch:compactJobMatch(body.jobMatch)
  };
}
async function currentUser(req,res){ try{const user=await getCurrentUser(req);if(!user){json(res,401,{error:"You must be signed in."});return null;}return user;}catch(error){console.error("Analysis history auth error:",error);json(res,500,{error:"Unable to verify your session."});return null;} }

module.exports=async function handler(req,res){
  if(!["GET","POST","DELETE"].includes(req.method))return methodNotAllowed(res);
  if((req.method==="POST"||req.method==="DELETE")&&!isSameOriginRequest(req))return json(res,403,{error:"Cross-origin history changes are not allowed."});
  if(req.method==="POST"&&(Number(req.headers?.["content-length"]||0)>MAX_BODY_BYTES||requestBodyBytes(req)>MAX_BODY_BYTES))return json(res,413,{error:"Analysis history request is too large."});
  const user=await currentUser(req,res);if(!user)return;
  try{
    if(req.method==="GET"){
      const rows=await supabase(`analysis_history?select=id,file_name,resume_score,career_profile_score,job_match_score,report_json,created_at&user_id=eq.${encodeURIComponent(user.id)}&order=created_at.desc&limit=50`);
      return json(res,200,{analyses:Array.isArray(rows)?rows:[]});
    }
    if(req.method==="DELETE"){
      const id=String(req.query?.id||"").trim();
      if(id&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))return json(res,400,{error:"Invalid analysis id."});
      const filter=id?`id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}`:`user_id=eq.${encodeURIComponent(user.id)}`;
      await supabase(`analysis_history?${filter}`,{method:"DELETE",headers:{Prefer:"return=minimal"}});
      return json(res,200,{deleted:true,all:!id});
    }

    let body=req.body;
    if(typeof body==="string"){try{body=JSON.parse(body);}catch(_){return json(res,400,{error:"Invalid request body."});}}
    if(!body||typeof body!=="object"||Array.isArray(body))return json(res,400,{error:"Invalid request body."});
    const resumeScore=clampScore(body.resumeScore), careerScore=clampScore(body.careerProfileScore);
    if(resumeScore===null||careerScore===null)return json(res,400,{error:"A valid resume score and career profile score are required."});
    const jobMatchScore=clampScore(body.jobMatchScore), report=compactReport(body), historyId=String(body.historyId||"").trim();

    if(historyId){
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(historyId))return json(res,400,{error:"Invalid history id."});
      const updated=await supabase(`analysis_history?id=eq.${encodeURIComponent(historyId)}&user_id=eq.${encodeURIComponent(user.id)}`,{method:"PATCH",headers:{Prefer:"return=representation","Content-Type":"application/json"},body:JSON.stringify({file_name:safeFileName(body.fileName),resume_score:resumeScore,career_profile_score:careerScore,job_match_score:jobMatchScore,report_json:report})});
      const analysis=Array.isArray(updated)?updated[0]:updated;
      // PostgREST returns an empty array when the row is missing or belongs to another user.
      // Keep those cases indistinguishable so this endpoint never confirms another user's record exists.
      if(!analysis)return json(res,404,{error:"Analysis history record not found."});
      return json(res,200,{analysis,updated:true});
    }

    const row=await supabase("analysis_history",{method:"POST",headers:{Prefer:"return=representation"},body:JSON.stringify({user_id:user.id,file_name:safeFileName(body.fileName),resume_score:resumeScore,career_profile_score:careerScore,job_match_score:jobMatchScore,report_json:report})});
    return json(res,201,{analysis:Array.isArray(row)?row[0]:row});
  }catch(error){console.error("Analysis history error:",error);return json(res,500,{error:"Unable to save or load analysis history."});}
};
