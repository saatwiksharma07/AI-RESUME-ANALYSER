// Opt-in real Supabase integration test. Use a disposable test project only.
// NEVER point this runner at a deployed GO RESUME production database.
// Uses the real API handlers and _auth Supabase HTTP integration, not mocks.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const marker = "I_CONFIRM_THIS_SUPABASE_PROJECT_IS_DISPOSABLE";
const localMarker = "I_CONFIRM_THIS_IS_A_LOCAL_SUPABASE_STACK";
const urlText = process.env.GO_RESUME_TEST_SUPABASE_URL || "";
const key = process.env.GO_RESUME_TEST_SUPABASE_SECRET_KEY || "";
const ref = process.env.GO_RESUME_TEST_SUPABASE_PROJECT_REF || "";
const productionRef = process.env.GO_RESUME_PRODUCTION_SUPABASE_PROJECT_REF || "";
const localMode = process.env.GO_RESUME_TEST_LOCAL === localMarker;
// Existing GO RESUME production project. Retain as an independent hard stop.
const knownProductionRefs = new Set(["htavdqeldtcepumdxetf"]);

if (localMode) {
  // This opt-in cannot be used to contact a hosted or tunneled HTTP endpoint.
  // It exists solely to test a fresh, disposable Supabase CLI Docker stack
  // whose API gateway binds to the default loopback port in GitHub Actions.
  if (process.env.GO_RESUME_TEST_ISOLATED !== marker || !key ||
      urlText !== "http://127.0.0.1:54321") {
    throw new Error("Local integration requires explicit isolation confirmation, loopback URL and local secret.");
  }
  if (process.env.SUPABASE_URL || process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Local integration refuses inherited application database credentials.");
  }
} else {
  if (process.env.GO_RESUME_TEST_ISOLATED !== marker || !urlText || !key || !ref) {
    throw new Error("Dedicated test Supabase credentials, project ref, and explicit isolation confirmation are required.");
  }
  const target = new URL(urlText);
  if (target.protocol !== "https:" ||
      target.host !== ref + ".supabase.co" ||
      ref.length < 10 ||
      !/^[a-z0-9]+$/.test(ref)) {
    throw new Error("Test URL must match the explicitly supplied dedicated Supabase project ref.");
  }
  // GitHub Actions does not inherit Vercel's SUPABASE_URL. Require a separate
  // production ref so test credentials can never silently target production.
  if (!/^[a-z0-9]{10,}$/.test(productionRef)) {
    throw new Error("A valid production Supabase project ref must be provided for isolation verification.");
  }
  if (ref === productionRef || knownProductionRefs.has(ref)) {
    throw new Error("Test Supabase project ref matches a production Supabase project; refusing to run.");
  }
  if (target.href !== target.origin + "/" ||
      (urlText !== target.origin && urlText !== target.origin + "/")) {
    throw new Error("Test Supabase URL must be an HTTPS project origin without a path or query.");
  }
  if (process.env.SUPABASE_URL && process.env.SUPABASE_URL.replace(/\/$/, "") === target.origin) {
    throw new Error("Test Supabase URL matches the regular application Supabase URL; refusing to modify it.");
  }
}
process.env.SUPABASE_URL = urlText.replace(/\/$/, "");
process.env.SUPABASE_SECRET_KEY = key;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
process.env.GO_RESUME_RATE_LIMIT_ENABLED = "false";

const { supabase } = require("../api/_auth");
const register = require("../api/auth/register");
const login = require("../api/auth/login");
const logout = require("../api/auth/logout");
const me = require("../api/auth/me");
const history = require("../api/analysis/history");

const runId = crypto.randomBytes(12).toString("hex");
const emailA = "integration-a-" + runId + "@example.invalid";
const emailB = "integration-b-" + runId + "@example.invalid";
const password = "T3st-Strong-" + crypto.randomBytes(12).toString("hex");
const createdIds = new Set();

function makeResponse() {
  return {
    statusCode: null, headers: {}, body: null,
    status(status) { this.statusCode = status; return this; },
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    end(payload) { this.body = JSON.parse(payload); }
  };
}
async function invoke(handler, method, cookie = "", body = {}, query = {}) {
  const res = makeResponse();
  await handler({
    method, body, query,
    headers: { host: "goresume.test.invalid", "x-forwarded-proto": "https",
      origin: "https://goresume.test.invalid", cookie }
  }, res);
  return res;
}
function cookieFrom(res) {
  assert.ok(res.headers["set-cookie"], "auth endpoint must issue a cookie");
  const cookie = res.headers["set-cookie"];
  return (Array.isArray(cookie) ? cookie[0] : cookie).split(";")[0];
}
async function cleanup() {
  for (const email of [emailA, emailB]) {
    // Cleanup by fresh random test addresses, not by broad deletes.
    const rows = await supabase("users?select=id&email=eq." + encodeURIComponent(email) + "&limit=2");
    for (const user of Array.isArray(rows) ? rows : []) createdIds.add(user.id);
  }
  for (const id of createdIds) {
    await supabase("users?id=eq." + encodeURIComponent(id), {
      method: "DELETE", headers: { Prefer: "return=minimal" }
    });
  }
}
async function run() {
  try {
    let a = await invoke(register, "POST", "", { name: "Integration Tester A", email: emailA, password });
    assert.equal(a.statusCode, 201, "account A registration");
    createdIds.add(a.body.user.id);
    const aCookie = cookieFrom(a);

    let b = await invoke(register, "POST", "", { name: "Integration Tester B", email: emailB, password });
    assert.equal(b.statusCode, 201, "account B registration");
    createdIds.add(b.body.user.id);
    const bCookie = cookieFrom(b);
    assert.notEqual(a.body.user.id, b.body.user.id);
    assert.notEqual(aCookie, bCookie);

    let res = await invoke(me, "GET", aCookie);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.user.id, a.body.user.id);

    res = await invoke(login, "POST", "", { email: emailA, password: "wrong-password" });
    assert.equal(res.statusCode, 401, "incorrect credentials rejected");
    res = await invoke(login, "POST", "", { email: emailA, password });
    assert.equal(res.statusCode, 200, "real password check and session login");
    const refreshedA = cookieFrom(res);

    res = await invoke(history, "POST", refreshedA, {
      fileName: "test-a.pdf", resumeScore: 81, careerProfileScore: 74,
      report: { feedback: ["Synthetic integration test; no actual resume"] }
    });
    assert.equal(res.statusCode, 201);
    const analysisId = res.body.analysis.id;

    res = await invoke(history, "GET", bCookie);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.analyses.length, 0, "account B must not see A's report");

    res = await invoke(history, "POST", bCookie, {
      historyId: analysisId, fileName: "b-should-not-edit.pdf",
      resumeScore: 2, careerProfileScore: 2
    });
    assert.equal(res.statusCode, 404, "account B must not edit A's report");

    res = await invoke(history, "DELETE", bCookie, {}, { id: analysisId });
    assert.equal(res.statusCode, 200);
    res = await invoke(history, "GET", refreshedA);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.analyses.length, 1, "account B must not delete A's report");
    assert.equal(res.body.analyses[0].id, analysisId);

    // Reverse direction: B has an independent history entry, and A must
    // neither list nor mutate it, even while both sessions are valid.
    res = await invoke(history, "POST", bCookie, {
      fileName: "test-b.pdf", resumeScore: 92, careerProfileScore: 88,
      report: { feedback: ["Independent synthetic B record"] }
    });
    assert.equal(res.statusCode, 201);
    const bAnalysisId = res.body.analysis.id;
    assert.notEqual(bAnalysisId, analysisId);

    res = await invoke(history, "GET", refreshedA);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.analyses.map(item => item.id), [analysisId],
      "account A must never list B's report");

    res = await invoke(history, "POST", refreshedA, {
      historyId: bAnalysisId, fileName: "a-should-not-edit.pdf",
      resumeScore: 1, careerProfileScore: 1
    });
    assert.equal(res.statusCode, 404, "account A must not edit B's report");

    res = await invoke(history, "DELETE", refreshedA, {}, { id: bAnalysisId });
    assert.equal(res.statusCode, 200);
    res = await invoke(history, "GET", bCookie);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.analyses.map(item => item.id), [bAnalysisId],
      "account A must not delete B's report");

    res = await invoke(history, "DELETE", refreshedA, {}, { id: analysisId });
    assert.equal(res.statusCode, 200);
    res = await invoke(history, "GET", refreshedA);
    assert.equal(res.body.analyses.length, 0);

    res = await invoke(history, "GET", bCookie);
    assert.deepEqual(res.body.analyses.map(item => item.id), [bAnalysisId],
      "deleting A's report must not delete B's report");
    res = await invoke(history, "DELETE", bCookie, {}, { id: bAnalysisId });
    assert.equal(res.statusCode, 200);

    res = await invoke(logout, "POST", refreshedA);
    assert.equal(res.statusCode, 200);
    res = await invoke(me, "GET", refreshedA);
    assert.equal(res.statusCode, 401, "logout invalidates the old session");

    res = await invoke(logout, "POST", bCookie);
    assert.equal(res.statusCode, 200);
    res = await invoke(me, "GET", bCookie);
    assert.equal(res.statusCode, 401, "account B logout invalidates its own session");

    res = await invoke(history, "GET");
    assert.equal(res.statusCode, 401, "anonymous history denied");

    // Exercise the actual account deletion endpoint with disposable account A.
    // A's history and sessions must cascade, while B stays untouched.
    res = await invoke(login, "POST", "", { email: emailA, password });
    assert.equal(res.statusCode, 200, "re-login A for explicit account deletion");
    const deletionCookie = cookieFrom(res);
    res = await invoke(me, "DELETE", deletionCookie, { password: "incorrect-password", confirmation: "DELETE" });
    assert.equal(res.statusCode, 403, "wrong password never deletes the account");
    res = await invoke(me, "GET", deletionCookie);
    assert.equal(res.statusCode, 200, "failed deletion retains the session");
    res = await invoke(me, "DELETE", deletionCookie, { password, confirmation: "DELETE" });
    assert.equal(res.statusCode, 200, "password-confirmed deletion succeeds");
    assert.equal(res.body.deleted, true);
    res = await invoke(me, "GET", deletionCookie);
    assert.equal(res.statusCode, 401, "account deletion invalidates all A sessions");
    res = await invoke(login, "POST", "", { email: emailA, password });
    assert.equal(res.statusCode, 401, "deleted account can no longer sign in");
    res = await invoke(login, "POST", "", { email: emailB, password });
    assert.equal(res.statusCode, 200, "deleting account A must not delete B");
    const remainingCookie = cookieFrom(res);
    res = await invoke(me, "GET", remainingCookie);
    assert.equal(res.statusCode, 200, "other account remains healthy");

    console.log("GO RESUME dedicated Supabase two-account + account deletion integration: PASS");
  } finally {
    // Remove both test accounts; ON DELETE CASCADE removes sessions/history.
    // If cleanup fails, mark the test failed so the operator can investigate.
    await cleanup();
  }
}
run().catch(error => {
  // Do not print the connection URL, credentials, cookies or account email.
  console.error("Supabase integration test failed:", error.message);
  process.exitCode = 1;
});
