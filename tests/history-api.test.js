const assert = require("assert");
const path = require("path");

const realRequestTooLarge = require("../api/_auth").requestTooLarge;
const authPath = require.resolve("../api/_auth");
const historyPath = require.resolve("../api/analysis/history");
let capturedQueries = [];
let mockUser = { id: "user-a", name: "Account A", email: "a@example.test" };
let allowSameOrigin = true;
require.cache[authPath] = {
  id: authPath, filename: authPath, loaded: true,
  exports: {
    json(res, status, body) {
      res.statusCode = status;
      res.headers["Content-Type"] = "application/json; charset=utf-8";
      res.headers["Cache-Control"] = "no-store";
      res.body = body;
      return body;
    },
    async supabase(query, options = {}) {
      capturedQueries.push({ query, options });
      if (query.startsWith("analysis_history?select=")) return [{ id: "record-a", user_id: "user-a" }];
      if (query === "analysis_history" && options.method === "POST") return [{ id: "record-new", user_id: "user-a" }];
      if (options.method === "PATCH") return [];
      return [];
    },
    async getCurrentUser() { return mockUser; },
    isSameOriginRequest() { return allowSameOrigin; },
    requestTooLarge: realRequestTooLarge
  }
};
delete require.cache[historyPath];
const handler = require("../api/analysis/history");

function response() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    end(body) { this.rawBody = body; }
  };
}
async function call(req) {
  const res = response();
  await handler(req, res);
  return res;
}
async function main() {
  capturedQueries = [];
  let res = await call({ method: "GET", headers: {}, query: {} });
  assert.strictEqual(res.statusCode, 200, "authenticated history GET should succeed");
  assert(capturedQueries[0].query.includes("user_id=eq.user-a"), "history GET must be scoped to the current account");

  capturedQueries = [];
  res = await call({
    method: "POST", headers: {}, query: {},
    body: { resumeScore: 80, careerProfileScore: 70, report: { feedback: ["x"] } }
  });
  assert.strictEqual(res.statusCode, 201, "valid history save should succeed");
  assert.strictEqual(capturedQueries[0].options.method, "POST");
  assert.strictEqual(JSON.parse(capturedQueries[0].options.body).user_id, "user-a", "history save must use authenticated account ID");

  capturedQueries = [];
  res = await call({
    method: "POST", headers: {}, query: {},
    body: { resumeScore: 80, careerProfileScore: 70, report: { feedback: ["x".repeat(1024 * 1024 + 10)] } }
  });
  assert.strictEqual(res.statusCode, 413, "oversized parsed JSON body must be rejected even without Content-Length");
  assert.strictEqual(capturedQueries.length, 0, "oversized request must not reach the database");

  capturedQueries = [];
  res = await call({
    method: "POST", headers: { "content-length": "not-a-number" }, query: {},
    body: { resumeScore: 80, careerProfileScore: 70, report: { feedback: ["x".repeat(1024 * 1024 + 10)] } }
  });
  assert.strictEqual(res.statusCode, 413, "invalid Content-Length must not bypass the parsed-body limit");
  assert.strictEqual(capturedQueries.length, 0, "invalid-header oversized body must not reach the database");

  capturedQueries = [];
  res = await call({
    method: "POST", headers: { "content-length": "1" }, query: {},
    body: { resumeScore: 80, careerProfileScore: 70, report: { feedback: ["x".repeat(1024 * 1024 + 10)] } }
  });
  assert.strictEqual(res.statusCode, 413, "a forged small Content-Length must not bypass the parsed-body limit");
  assert.strictEqual(capturedQueries.length, 0, "forged-header oversized body must not reach the database");

  capturedQueries = [];
  res = await call({
    method: "POST", headers: {}, query: {},
    body: { resumeScore: 80, careerProfileScore: 70, historyId: "123e4567-e89b-42d3-a456-426614174000", fileName: "other.pdf" }
  });
  assert.strictEqual(res.statusCode, 404, "updating another or missing user's record must not succeed");
  assert(capturedQueries[0].query.includes("id=eq.123e4567-e89b-42d3-a456-426614174000"));
  assert(capturedQueries[0].query.includes("user_id=eq.user-a"), "history update must include the current account scope");

  capturedQueries = [];
  res = await call({ method: "DELETE", headers: {}, query: { id: "123e4567-e89b-42d3-a456-426614174000" } });
  assert.strictEqual(res.statusCode, 200);
  assert(capturedQueries[0].query.includes("user_id=eq.user-a"), "history delete must include the current account scope");

  allowSameOrigin = false;
  for (const method of ["POST", "DELETE"]) {
    capturedQueries = [];
    res = await call({
      method, headers: { origin: "https://another-site.test" }, query: {},
      body: { resumeScore: 80, careerProfileScore: 70 }
    });
    assert.strictEqual(res.statusCode, 403, method + " must deny cross-origin requests");
    assert.strictEqual(capturedQueries.length, 0, "cross-origin requests must not reach the database");
  }
  allowSameOrigin = true;

  capturedQueries = [];
  res = await call({ method: "DELETE", headers: {}, query: { id: "not-a-uuid" } });
  assert.strictEqual(res.statusCode, 400, "invalid deletion IDs must be rejected");
  assert.strictEqual(capturedQueries.length, 0, "invalid deletion IDs must not reach the database");

  mockUser = null;
  res = await call({ method: "GET", headers: {}, query: {} });
  assert.strictEqual(res.statusCode, 401, "unauthenticated history access must be denied");
  for (const method of ["POST", "DELETE"]) {
    capturedQueries = [];
    res = await call({
      method, headers: {}, query: {},
      body: { resumeScore: 80, careerProfileScore: 70 }
    });
    assert.strictEqual(res.statusCode, 401, method + " must require authentication");
    assert.strictEqual(capturedQueries.length, 0, "unauthenticated requests must not reach the database");
  }
  console.log("GO RESUME history API security tests: PASS");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
