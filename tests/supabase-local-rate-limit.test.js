// Real local-Supabase integration: the rate-limiter RPC must enforce the
// configured limit, and the browser's anon key must never access private data.
// Only a disposable loopback Docker API is accepted; no production calls.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

if (process.env.GO_RESUME_TEST_LOCAL !== "I_CONFIRM_THIS_IS_A_LOCAL_SUPABASE_STACK" ||
    process.env.GO_RESUME_TEST_ISOLATED !== "I_CONFIRM_THIS_SUPABASE_PROJECT_IS_DISPOSABLE" ||
    process.env.GO_RESUME_TEST_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    !process.env.GO_RESUME_TEST_SUPABASE_SECRET_KEY ||
    !process.env.GO_RESUME_TEST_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_URL || process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw Error("Refusing rate limit integration without an isolated local Docker Supabase API.");
}

const apiUrl = process.env.GO_RESUME_TEST_SUPABASE_URL;
const anonKey = process.env.GO_RESUME_TEST_SUPABASE_ANON_KEY;
process.env.SUPABASE_URL = apiUrl;
process.env.SUPABASE_SECRET_KEY = process.env.GO_RESUME_TEST_SUPABASE_SECRET_KEY;
process.env.GO_RESUME_RATE_LIMIT_ENABLED = "true";
process.env.GO_RESUME_RATE_LIMIT_SALT = "integration-tests-only-strong-rate-limit-secret-2026";

const { supabase } = require("../api/_auth");
const login = require("../api/auth/login");

function makeResponse() {
  return {
    statusCode: null, body: null, headers: {},
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    end(body) { this.body = JSON.parse(body); }
  };
}

async function test() {
  const unique = crypto.randomBytes(12).toString("hex");
  const ip = "198.51.100.42"; // synthetic test IP, not an actual client
  const email = "rate-limit-" + unique + "@example.invalid";
  for (let n = 1; n <= 13; n++) {
    const res = makeResponse();
    await login({
      method: "POST",
      body: { email, password: "synthetic-wrong-password-123" },
      headers: {
        host: "goresume.test.invalid",
        origin: "https://goresume.test.invalid",
        "x-forwarded-proto": "https",
        "x-vercel-forwarded-for": ip
      }
    }, res);
    assert.equal(res.statusCode, n <= 12 ? 401 : 429,
      "auth/email limit must allow 12 attempts and deny the 13th");
    if (n === 13) {
      assert.equal(res.body.code, "RATE_LIMITED");
      assert.ok(Number(res.headers["retry-after"]) > 0,
        "429 must include Retry-After");
    }
  }

  const forbiddenBody = JSON.stringify({
    p_bucket: "auth-email",
    p_subject_hash: crypto.randomBytes(32).toString("hex"),
    p_limit: 1,
    p_window_seconds: 60
  });
  const anonHeaders = {
    "apikey": anonKey,
    "Content-Type": "application/json"
  };
  // New sb_publishable_ keys are gateway API keys, not bearer JWTs.
  // Legacy anon keys are JWTs and can also be sent as Authorization.
  if (!anonKey.startsWith("sb_publishable_")) {
    anonHeaders.Authorization = "Bearer " + anonKey;
  }
  const forbiddenRpc = await fetch(apiUrl + "/rest/v1/rpc/consume_go_resume_rate_limit", {
    method: "POST", headers: anonHeaders, body: forbiddenBody
  });
  assert.ok([401, 403, 404].includes(forbiddenRpc.status),
    "anonymous browser role must not be able to call privileged rate limiter RPC");

  const forbiddenUsers = await fetch(apiUrl + "/rest/v1/users?select=id&limit=1", {
    method: "GET", headers: anonHeaders
  });
  assert.ok([401, 403, 404].includes(forbiddenUsers.status),
    "anonymous browser role must not read private users table");

  // Service role must still be able to use the SQL RPC, ensuring 429 was
  // enforcement (rather than a permanent fail-closed 503).
  const direct = await supabase("rpc/consume_go_resume_rate_limit", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      p_bucket: "ai-user",
      p_subject_hash: crypto.randomBytes(32).toString("hex"),
      p_limit: 1,
      p_window_seconds: 60
    })
  });
  assert.equal((Array.isArray(direct) ? direct[0] : direct).allowed, true);
  console.log("GO RESUME disposable local Supabase rate limiting and API access: PASS");
}
test().catch(error => {
  console.error("Local Supabase rate-limit integration failed:", error.message);
  process.exitCode = 1;
});
