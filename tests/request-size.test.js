// API payload-size checks must inspect the parsed body, not trust Content-Length.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const authPath = require.resolve("../api/_auth");
const realAuth = require("../api/_auth");
const { requestTooLarge } = realAuth;

const limit = 100;
assert.equal(requestTooLarge({ headers: {}, body: { text: "hello" } }, limit), false);
assert.equal(requestTooLarge({ headers: {}, body: "🙂".repeat(30) }, limit), true, "UTF-8 bytes count, not characters");
assert.equal(requestTooLarge({ headers: {}, body: { text: "x".repeat(150) } }, limit), true, "missing Content-Length must not bypass limit");
assert.equal(requestTooLarge({ headers: { "content-length": "1" }, body: { text: "x".repeat(150) } }, limit), true, "understated Content-Length must not bypass limit");
assert.equal(requestTooLarge({ headers: { "content-length": "unknown" }, body: { text: "x".repeat(150) } }, limit), true, "malformed Content-Length must not bypass limit");
assert.equal(requestTooLarge({ headers: { "content-length": "101" }, body: { text: "ok" } }, limit), true, "oversized declared length must be rejected");
assert.equal(requestTooLarge({ headers: {}, body: null }, limit), false);
const cyclic = {};
cyclic.self = cyclic;
assert.equal(requestTooLarge({ headers: {}, body: cyclic }, limit), true, "non-serializable bodies must fail closed");

function response() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    end(body) { this.body = JSON.parse(body); return this; }
  };
}

async function main() {
  let authChecks = 0;
  // The Gemini endpoint is server-side; mock auth so no external calls or keys are needed.
  require.cache[authPath].exports = {
    ...realAuth,
    json(res, code, data) {
      res.statusCode = code;
      res.body = data;
      return res;
    },
    isSameOriginRequest() { return true; },
    async getCurrentUser() { authChecks++; return null; }
  };
  const ai = require("../api/ai/analyse");
  for (const headers of [{}, { "content-length": "2" }, { "content-length": "invalid" }]) {
    authChecks = 0;
    const res = response();
    await ai({
      method: "POST",
      headers,
      body: { resume: { summary: "x".repeat(1024 * 1024 + 100) } }
    }, res);
    assert.equal(res.statusCode, 413, "oversized AI request must be rejected");
    assert.equal(authChecks, 0, "oversized AI request must be rejected before authentication or provider use");
  }
  const smallAI = response();
  await ai({ method: "POST", headers: {}, body: { resume: { summary: "hello" } } }, smallAI);
  assert.equal(smallAI.statusCode, 401, "small requests should proceed to authentication");

  // Career Intelligence imports the same CommonJS auth module through ESM.
  // Grant a fake account only for this in-process endpoint test.
  require.cache[authPath].exports = {
    ...realAuth,
    isSameOriginRequest() { return true; },
    async getCurrentUser() { return { id: "user-test" }; }
  };
  const mlUrl = pathToFileURL(path.resolve("api/ml/career-intelligence.js")).href;
  const mlModule = await import(mlUrl);
  const ml = mlModule.default;
  for (const headers of [{}, { "content-length": "1" }, { "content-length": "invalid" }]) {
    const res = response();
    await ml({
      method: "POST",
      headers,
      body: { resume: { summary: "x".repeat(512 * 1024 + 100) } }
    }, res);
    assert.equal(res.statusCode, 413, "oversized ML request must be rejected");
  }
  const validML = response();
  await ml({
    method: "POST",
    headers: {},
    body: { resume: { summary: "Python backend engineer building APIs with PostgreSQL and automated testing." } }
  }, validML);
  assert.equal(validML.statusCode, 200, "normal-size ML request should still run");
  assert.ok(Array.isArray(validML.body.predictions) && validML.body.predictions.length, "normal ML request should return predictions");

  console.log("GO RESUME API parsed-body limit tests: PASS");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
