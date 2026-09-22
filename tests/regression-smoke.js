const fs = require("fs");
function read(path){return fs.readFileSync(path,"utf8");}
function assert(condition,message){if(!condition) throw new Error(message);}
const auth=read("api/_auth.js");
assert(auth.includes('const SESSION_COOKIE = "go_resume_session";'),"Session cookie definition missing");
assert(auth.includes("HttpOnly; SameSite=Lax"),"Session cookie must be HttpOnly and SameSite=Lax");
assert(auth.includes("tokenHash(token)"),"Sessions must be looked up by hashed token");
assert(!auth.includes("localStorage"),"Server auth must not depend on localStorage");
const login=read("api/auth/login.js");
assert(login.includes("createSession(user.id)"),"Login must create a server session");
assert(login.includes("setSessionCookie(res, session.token)"),"Login must issue the session cookie");
const linkedin=read("api/linkedin/callback.js");
assert(linkedin.includes("stateData.userId"),"LinkedIn OAuth state must carry account binding");
assert(linkedin.includes("currentUser.id"),"LinkedIn callback must use authenticated account");
assert(linkedin.includes("linkedin_sub"),"LinkedIn identity must be persisted server-side");
assert(linkedin.includes("already connected to another GO RESUME account"),"LinkedIn identity collision must be blocked");
const account=read("frontend/account.js");
assert(account.includes("/api/auth/me"),"Account UI must resolve the server session");
assert(account.includes("/api/linkedin/me"),"Account UI must resolve LinkedIn status server-side");
assert(!/localStorage\\.setItem\\([\\s\\S]*goResume\\.linkedin\\.token|localStorage\\[[\\s\\S]*goResume\\.linkedin\\.token/.test(account),"Browser must not persist a LinkedIn identity token");\nassert(!/sessionStorage\\.setItem\\([\\s\\S]*goResume\\.linkedin\\.token|sessionStorage\\[[\\s\\S]*goResume\\.linkedin\\.token/.test(account),"Browser must not persist a LinkedIn identity token");
const job=read("job/job-match.js");
assert(job.includes("job-match-intelligence-v2-fixed.js"),"V2.5 intelligence matcher must be loaded");
assert(job.includes("job-match-evidence-v11.js"),"Unified evidence bridge must be loaded");
const evidence=read("job/job-match-evidence-v11.js");
assert(evidence.includes("intelligenceMatchScore"),"Intelligence Match must remain separately named");
assert(evidence.includes("evidenceMatchScore"),"Evidence Match must remain separately named");
assert(evidence.includes("goResume:job-match-evidence-ready"),"Evidence completion event must be emitted");
console.log("GO RESUME functional regression invariants: PASS");
