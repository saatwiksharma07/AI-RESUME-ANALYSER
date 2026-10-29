// Handler-level tests for login/register body size enforcement.
// Verify that a client cannot evade limits with an absent or forged header.
const assert = require("node:assert/strict");
const authPath = require.resolve("../api/_auth");
const original = require("../api/_auth");
let databaseCalls = 0;
require.cache[authPath].exports = {
  ...original,
  async supabase() { databaseCalls++; return [{ id: "existing-account" }]; },
  isSameOriginRequest() { return true; }
};
const handlers = {
  login: require("../api/auth/login.js"),
  register: require("../api/auth/register.js")
};
function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    setHeader() {},
    end(body) { this.body = JSON.parse(body); }
  };
}
async function send(handler, body, headers = {}) {
  const res = response();
  await handler({ method: "POST", body, headers }, res);
  return res;
}
async function main() {
  for (const [name, handler] of Object.entries(handlers)) {
    for (const headers of [{}, { "content-length": "1" }, { "content-length": "invalid" }]) {
      databaseCalls = 0;
      const res = await send(handler, { email: "test@example.com", password: "password123", notes: "x".repeat(32768) }, headers);
      assert.equal(res.statusCode, 413, name + " should reject oversized parsed bodies");
      assert.equal(databaseCalls, 0, name + " must reject before accessing Supabase");
    }
    databaseCalls = 0;
    const declared = await send(handler, { email: "test@example.com", password: "password123" }, { "content-length": "32769" });
    assert.equal(declared.statusCode, 413, name + " should reject oversized declared bodies");
    assert.equal(databaseCalls, 0);
    const normal = await send(handler, { email: "test@example.com", password: "password123", name: "Test User" });
    assert.equal(normal.statusCode, name === "login" ? 401 : 409, name + " should still process valid-size input");
    assert.ok(databaseCalls > 0, name + " should reach Supabase for allowed input");
  }
  console.log("GO RESUME authentication request-size regression: PASS");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
