// Run real auth and history HTTP handlers against an isolated fake PostgREST
// store. This tests account boundaries without touching production user data.
// Separate real-Supabase acceptance testing remains required for deployment.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const authPath = require.resolve("../api/_auth");
const real = require("../api/_auth");

const users = [];
const history = [];
const sessions = new Map();
let nextId = 1;
const uuid = () => "00000000-0000-4000-8000-" + String(nextId++).padStart(12, "0");

async function fakeSupabase(query, options = {}) {
  const method = options.method || "GET";
  const params = new URLSearchParams(query.split("?")[1] || "");
  if (query.startsWith("users?")) {
    const email = String(params.get("email") || "").replace(/^eq\./, "");
    const match = users.find(user => user.email === email);
    return match ? [{ ...match }] : [];
  }
  if (query === "users" && method === "POST") {
    const user = { ...JSON.parse(options.body), id: uuid() };
    users.push(user);
    return [user];
  }
  if (query.startsWith("analysis_history?")) {
    const userId = String(params.get("user_id") || "").replace(/^eq\./, "");
    const recordId = String(params.get("id") || "").replace(/^eq\./, "");
    const owned = history.filter(item => item.user_id === userId && (!recordId || item.id === recordId));
    if (method === "GET") return owned.map(item => ({ ...item }));
    if (method === "PATCH") {
      owned.forEach(item => Object.assign(item, JSON.parse(options.body)));
      return owned.map(item => ({ ...item }));
    }
    if (method === "DELETE") {
      for (const record of owned) history.splice(history.indexOf(record), 1);
      return null;
    }
  }
  if (query === "analysis_history" && method === "POST") {
    const item = { id: uuid(), ...JSON.parse(options.body), created_at: new Date().toISOString() };
    history.push(item);
    return [item];
  }
  throw Error("Unexpected fake PostgREST query: " + query);
}

function cookieSession(req) {
  const token = /(?:^|;\s*)go_resume_session=([^;]+)/.exec(req.headers?.cookie || "")?.[1];
  const userId = sessions.get(token);
  const user = users.find(entry => entry.id === userId);
  return user ? { ...user, token } : null;
}

require.cache[authPath].exports = {
  ...real, supabase: fakeSupabase,
  async createSession(userId) {
    const token = crypto.randomBytes(18).toString("hex");
    sessions.set(token, userId);
    return { token };
  },
  async getCurrentUser(req) { return cookieSession(req); },
  async deleteCurrentSession(req) {
    const token = /(?:^|;\s*)go_resume_session=([^;]+)/.exec(req.headers?.cookie || "")?.[1];
    sessions.delete(token);
  }
};
const register = require("../api/auth/register");
const login = require("../api/auth/login");
const logout = require("../api/auth/logout");
const historyHandler = require("../api/analysis/history");

function response() {
  return {
    statusCode: null, headers: {}, body: null,
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    end(payload) { this.body = JSON.parse(payload); }
  };
}
async function invoke(fn, method, cookie = "", body = {}, query = {}) {
  const res = response();
  await fn({ method, headers: {
    host: "goresume.example.invalid",
    "x-forwarded-proto": "https",
    origin: "https://goresume.example.invalid",
    cookie
  }, query, body }, res);
  return res;
}
function sessionCookie(res) {
  assert.ok(res.headers["set-cookie"], "auth cookie is issued");
  return res.headers["set-cookie"].split(";")[0];
}

async function main() {
  const a = await invoke(register, "POST", "", { name: "Account A", email: "a@example.invalid", password: "sample-a-strong-123" });
  const b = await invoke(register, "POST", "", { name: "Account B", email: "b@example.invalid", password: "sample-b-strong-123" });
  assert.equal(a.statusCode, 201);
  assert.equal(b.statusCode, 201);
  assert.notEqual(a.body.user.id, b.body.user.id);
  let cookieA = sessionCookie(a);
  const cookieB = sessionCookie(b);
  assert.notEqual(cookieA, cookieB, "sessions for accounts are separate");

  const badLogin = await invoke(login, "POST", "", { email: "a@example.invalid", password: "not-the-password" });
  assert.equal(badLogin.statusCode, 401);
  const goodLogin = await invoke(login, "POST", "", { email: "a@example.invalid", password: "sample-a-strong-123" });
  assert.equal(goodLogin.statusCode, 200);
  cookieA = sessionCookie(goodLogin);

  let result = await invoke(historyHandler, "POST", cookieA, { fileName: "a.pdf", resumeScore: 81, careerProfileScore: 75, report: { feedback: ["A only"] } });
  assert.equal(result.statusCode, 201);
  const recordA = result.body.analysis.id;

  result = await invoke(historyHandler, "GET", cookieB);
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.body.analyses, [], "B must never list A's report");

  result = await invoke(historyHandler, "POST", cookieB, {
    historyId: recordA, fileName: "overwrite.pdf", resumeScore: 5, careerProfileScore: 9
  });
  assert.equal(result.statusCode, 404, "B must not update A's report");

  result = await invoke(historyHandler, "DELETE", cookieB, {}, { id: recordA });
  assert.equal(result.statusCode, 200, "deletes must not disclose another user's record");
  result = await invoke(historyHandler, "GET", cookieA);
  assert.equal(result.body.analyses.length, 1, "B's delete must not remove A's report");
  assert.equal(result.body.analyses[0].id, recordA);
  assert.equal(result.body.analyses[0].resume_score, 81);

  result = await invoke(historyHandler, "POST", cookieB, { fileName: "b.pdf", resumeScore: 90, careerProfileScore: 90 });
  assert.equal(result.statusCode, 201);
  const recordB = result.body.analysis.id;
  assert.notEqual(recordA, recordB);
  result = await invoke(historyHandler, "GET", cookieA);
  assert.deepEqual(result.body.analyses.map(x => x.id), [recordA], "A must not view B's report");

  result = await invoke(historyHandler, "DELETE", cookieA, {}, {});
  assert.equal(result.statusCode, 200);
  assert.equal((await invoke(historyHandler, "GET", cookieA)).body.analyses.length, 0);
  assert.deepEqual((await invoke(historyHandler, "GET", cookieB)).body.analyses.map(x => x.id), [recordB]);

  result = await invoke(logout, "POST", cookieA);
  assert.equal(result.statusCode, 200);
  assert.equal((await invoke(historyHandler, "GET", cookieA)).statusCode, 401, "logout must invalidate old sessions");
  assert.equal((await invoke(historyHandler, "GET", "")).statusCode, 401, "anonymous access denied");
  assert.equal(users.length, 2);
  assert.equal(history.length, 1);
  console.log("GO RESUME dual-account handler integration regression: PASS");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
