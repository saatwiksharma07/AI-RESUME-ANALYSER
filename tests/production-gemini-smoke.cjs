// Real Gemini provider smoke test using only invented career evidence.
// Creates and deletes one unique synthetic production account in this run.
// Never sends user resumes, credentials, contact values or private provider data.
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const ORIGIN = "https://ai-resume-analyser-two-drab.vercel.app";
const marker = randomBytes(8).toString("hex");
const email = "goresume-gemini-ci-" + marker + "@example.invalid";
const password = "GeminiSynthetic!" + randomBytes(12).toString("hex");
let cookie="",attempted=false,removed=false;

async function call(method,path,data,withCookie=true,timeout=20000) {
  const headers = {Origin:ORIGIN,Accept:"application/json"};
  if (data !== undefined) headers["Content-Type"]="application/json";
  if (withCookie && cookie) headers.Cookie=cookie;
  const response=await fetch(ORIGIN+path,{
    method,redirect:"manual",cache:"no-store",headers,
    body:data===undefined?undefined:JSON.stringify(data),
    signal:AbortSignal.timeout(timeout)
  });
  let result={};
  try { result=await response.json(); } catch (_) {}
  return {status:response.status,data:result,headers:response.headers};
}
function takeCookie(response) {
  const first=(response.headers.get("set-cookie")||"").split(";")[0].trim();
  assert.match(first,/^go_resume_session=[^;]+$/);
  cookie=first;
}
async function cleanup() {
  if(!attempted||removed)return;
  try {
    if(!cookie){
      const login=await call("POST","/api/auth/login",{email,password},false);
      if(login.status===401)return;
      assert.equal(login.status,200,"cleanup login failed");
      takeCookie(login);
    }
    let response=await call("DELETE","/api/auth/me",{password,confirmation:"DELETE"});
    if(response.status===401){
      const login=await call("POST","/api/auth/login",{email,password},false);
      assert.equal(login.status,200,"cleanup re-login failed");
      takeCookie(login);
      response=await call("DELETE","/api/auth/me",{password,confirmation:"DELETE"});
    }
    assert.equal(response.status,200,"cleanup deletion failed");
    assert.equal(response.data.deleted,true);
    removed=true;
    console.log("PASS deleted Gemini synthetic test account");
  }catch(error){
    console.error("GEMINI SYNTHETIC CLEANUP REQUIRED, marker:",marker);
    throw error;
  }
}
const SYNTHETIC = {
  evidence:{
    version:"synthetic-provider-probe-1",
    candidate:{
      name:"Synthetic Candidate",
      summary:"Software engineer building small Python API projects for a fictional portfolio",
      email:"synthetic@example.invalid",phone:"0000000000"
    },
    evidence:{
      skills:["Python","SQL","Git"],
      experience:["Software Engineering Intern at Example Labs (fictional), built a Python dashboard in 2025"],
      projects:["API Monitor, a fictional Python project with SQL reporting"],
      education:["Bachelor of Technology, Example University (fictional), 2024"]
    },
    derivedSignals:{hasContactEmail:true,hasContactPhone:true},
    externalEvidence:{github:{available:false,verified:false},linkedin:{available:false,verified:false}},
    analysisScores:{resumeScore:81,careerProfileScore:74}
  },
  analysis:{resumeScore:81,careerProfileScore:74,
    feedback:["Use measurable outcomes when you have verifiable project results"]}
};

async function main() {
  console.log("GO RESUME Gemini synthetic provider marker:",marker);
  let failure=null;
  try {
    attempted=true;
    const signup=await call("POST","/api/auth/register",
      {name:"Synthetic Gemini Test",email,password},false);
    assert.equal(signup.status,201,"synthetic registration");
    takeCookie(signup);

    const result=await call("POST","/api/ai/analyse",SYNTHETIC,true,45000);
    if(result.status!==200){
      const category=String(result.data?.code||"UNKNOWN").slice(0,70);
      const upstream=Number(result.data?.providerStatus)||null;
      throw new Error("Gemini live response HTTP "+result.status+
        ", category "+category+", providerStatus "+String(upstream));
    }
    const output=result.data?.coaching;
    assert.ok(output && typeof output==="object","Missing coaching object");
    assert.ok(typeof output.headline==="string" && output.headline.trim(),"Missing coaching headline");
    assert.ok(typeof output.executiveSummary==="string" && output.executiveSummary.trim(),"Missing summary");
    assert.ok(Array.isArray(output.strengths) && output.strengths.length,"Missing strengths");
    assert.ok(Array.isArray(output.priorityFixes),"Missing priority advice");
    assert.ok(Array.isArray(output.thirtyDayPlan) && output.thirtyDayPlan.length,"Missing 30-day plan");
    assert.equal(result.data.evidenceVersion,"synthetic-provider-probe-1");
    console.log("PASS live Gemini structured coaching, model:",String(result.data.model||"unknown").slice(0,65));
  }catch(error){failure=error;}
  finally {try{await cleanup();}catch(e){failure=e;}}
  if(failure)throw failure;
  console.log("GO RESUME GEMINI PRODUCTION SYNTHETIC SMOKE: PASS");
}
main().catch(error=>{
  console.error("GO RESUME Gemini production smoke FAILED:",error.message);
  process.exitCode=1;
});
