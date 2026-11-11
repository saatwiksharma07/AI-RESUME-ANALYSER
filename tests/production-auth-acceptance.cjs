// GO RESUME — production authenticated API acceptance with a disposable
// synthetic test account. Uses only the app's own public HTTP APIs.
// Never targets existing accounts, real resumes, provider APIs or users' data.
// Every successful test registration is followed by password-confirmed deletion.
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");

const base = new URL("https://ai-resume-analyser-two-drab.vercel.app");
const marker = randomBytes(8).toString("hex");
const email = "goresume-ci-" + marker + "@example.invalid";
const password = "Goresume!Release-" + randomBytes(12).toString("hex");
let cookie = "";
let signupAttempted = false;
let deleted = false;

function requireStatus(response, expected, label) {
  assert.equal(response.status, expected,
    label + " must return HTTP " + expected + ", received " + response.status);
}
function cookieFrom(response) {
  const setCookie = response.headers.get("set-cookie") || "";
  const first = setCookie.split(";")[0].trim();
  assert.match(first, /^go_resume_session=[^;]+$/,
    "Missing account session cookie");
  return first;
}
async function send(method, path, body = undefined, session = cookie) {
  assert.ok(["GET","POST","DELETE"].includes(method), "Unsupported acceptance method");
  const url = new URL(path, base);
  assert.equal(url.origin, base.origin);
  const headers = { Origin:base.origin, Accept:"application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (session) headers.Cookie = session;
  const response = await fetch(url, {
    method, redirect:"manual", cache:"no-store", headers,
    body:body === undefined ? undefined : JSON.stringify(body),
    signal:AbortSignal.timeout(20000)
  });
  let payload = {};
  try { payload = await response.json(); } catch (_) {}
  return {status:response.status, headers:response.headers, data:payload};
}
async function signIn() {
  const response = await send("POST","/api/auth/login",{email,password},"");
  requireStatus(response,200,"Synthetic account login");
  cookie = cookieFrom(response);
  return response;
}
async function cleanUp() {
  if (!signupAttempted || deleted) return;
  // A registration response could be lost after account creation; use the
  // random synthetic identity to recover a session if that happened.
  try {
    if (!cookie) {
      const login = await send("POST","/api/auth/login",{email,password},"");
      if (login.status === 401) return; // account was never created
      requireStatus(login,200,"Cleanup session recovery");
      cookie = cookieFrom(login);
    }
    let removal = await send("DELETE","/api/auth/me",
      {password,confirmation:"DELETE"});
    if (removal.status === 401) {
      await signIn();
      removal = await send("DELETE","/api/auth/me",
        {password,confirmation:"DELETE"});
    }
    requireStatus(removal,200,"Synthetic account cleanup");
    assert.equal(removal.data.deleted,true);
    deleted = true;
    console.log("PASS guaranteed synthetic account cleanup");
  } catch (error) {
    // Only the random, non-personal marker is printed for targeted cleanup.
    console.error("SYNTHETIC ACCOUNT CLEANUP REQUIRED, run marker:", marker);
    throw error;
  }
}

async function main() {
  console.log("GO RESUME synthetic live acceptance marker:", marker);
  let testError = null;
  try {
    const anonymous = await send("GET","/api/auth/me",undefined,"");
    requireStatus(anonymous,401,"Anonymous account check");

    signupAttempted = true;
    const signup = await send("POST","/api/auth/register",
      {name:"Synthetic Release Tester",email,password},"");
    requireStatus(signup,201,"Synthetic registration");
    assert.ok(signup.data.user?.id,"Registration must return a user id");
    assert.equal(signup.data.user?.email,email);
    cookie = cookieFrom(signup);

    let response = await send("GET","/api/auth/me");
    requireStatus(response,200,"Session authenticated");
    assert.equal(response.data.user?.id,signup.data.user.id);
    console.log("PASS registration and authenticated session");

    response = await send("GET","/api/analysis/history");
    requireStatus(response,200,"New account history");
    assert.deepEqual(response.data.analyses,[],"New synthetic account must have no history");

    const body = {
      fileName:"synthetic-release-" + marker + ".pdf",
      resumeScore:82,careerProfileScore:76,
      report:{feedback:["Synthetic API acceptance only; no actual resume"]}
    };
    response = await send("POST","/api/analysis/history",body);
    requireStatus(response,201,"Save synthetic analysis");
    const firstId = response.data.analysis?.id;
    assert.match(firstId||"",/^[0-9a-f-]{36}$/i);

    response = await send("GET","/api/analysis/history");
    requireStatus(response,200,"Read synthetic history");
    assert.ok(response.data.analyses.some(x=>x.id===firstId),
      "Own history record must be visible");

    response = await send("DELETE","/api/analysis/history?id="+encodeURIComponent(firstId));
    requireStatus(response,200,"Delete one synthetic analysis");
    response = await send("GET","/api/analysis/history");
    assert.equal(response.data.analyses.length,0,
      "Individual analysis deletion must persist");

    response = await send("POST","/api/analysis/history",body);
    requireStatus(response,201,"Create synthetic history for clear-all");
    response = await send("DELETE","/api/analysis/history");
    requireStatus(response,200,"Clear all synthetic history");
    response = await send("GET","/api/analysis/history");
    assert.deepEqual(response.data.analyses,[]);
    console.log("PASS own history save, view, delete-one and clear-all");

    response = await send("POST","/api/auth/logout");
    requireStatus(response,200,"Logout");
    response = await send("GET","/api/auth/me");
    requireStatus(response,401,"Logout invalidates session");
    cookie = "";
    await signIn();
    console.log("PASS logout and sign-in");

    response = await send("DELETE","/api/auth/me",
      {password:"deliberately-wrong-password",confirmation:"DELETE"});
    requireStatus(response,403,"Reject wrong account password");
    response = await send("GET","/api/auth/me");
    requireStatus(response,200,"Wrong password preserves account");

    response = await send("DELETE","/api/auth/me",
      {password,confirmation:"DELETE"});
    requireStatus(response,200,"Delete synthetic test account");
    assert.equal(response.data.deleted,true);
    deleted = true;
    response = await send("GET","/api/auth/me");
    requireStatus(response,401,"Deleted session invalidated");
    response = await send("POST","/api/auth/login",{email,password},"");
    requireStatus(response,401,"Deleted account cannot log in");
    console.log("PASS wrong-password denial, account removal and session invalidation");
    console.log("GO RESUME PRODUCTION AUTH ACCEPTANCE: PASS, synthetic account deleted");
  } catch (error) {
    testError = error;
  } finally {
    try { await cleanUp(); }
    catch (cleanupError) { testError = cleanupError; }
  }
  if (testError) throw testError;
}

main().catch(error=>{
  console.error("GO RESUME production synthetic acceptance FAILED:",error.message);
  process.exitCode=1;
});
