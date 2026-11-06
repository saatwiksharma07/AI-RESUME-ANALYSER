// Opt-in hosted staging rate-limit acceptance test. It must NEVER run on
// the production GO RESUME project or any URL chosen by an untrusted caller.
// Uses real login handler + real Supabase REST/RPC, not an in-memory mock.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const STAGING_URL = "https://ylltkxofujzhlnksiodv.supabase.co";
const STAGING_REF = "ylltkxofujzhlnksiodv";
const PRODUCTION_REF = "htavdqeldtcepumdxetf";
const key = process.env.GO_RESUME_TEST_SUPABASE_SECRET_KEY || "";
if (process.env.GO_RESUME_TEST_ISOLATED !== "I_CONFIRM_THIS_SUPABASE_PROJECT_IS_DISPOSABLE" ||
    process.env.GO_RESUME_TEST_LOCAL ||
    process.env.GO_RESUME_TEST_SUPABASE_URL !== STAGING_URL ||
    process.env.GO_RESUME_TEST_SUPABASE_PROJECT_REF !== STAGING_REF ||
    process.env.GO_RESUME_PRODUCTION_SUPABASE_PROJECT_REF !== PRODUCTION_REF ||
    STAGING_REF === PRODUCTION_REF ||
    !key ||
    process.env.SUPABASE_URL ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error("Refusing hosted rate-limit test without isolated, pinned staging configuration.");
}

process.env.SUPABASE_URL = STAGING_URL;
process.env.SUPABASE_SECRET_KEY = key;
process.env.GO_RESUME_RATE_LIMIT_ENABLED = "true";
// Test-only salt. This does not change the staging or production app settings.
// Every execution uses random identities, then deletes only their counters.
process.env.GO_RESUME_RATE_LIMIT_SALT = "go-resume-hosted-staging-rate-test-only-2026";

const { supabase } = require("../api/_auth");
const { identityHash, RULES } = require("../api/_rate-limit");
const login = require("../api/auth/login");
const random = crypto.randomBytes(12).toString("hex");
const email = "rate-test-" + random + "@example.invalid";
// RFC 3849 documentation address, unique per test execution.
const ip = "2001:db8:" + random.slice(0, 4) + ":" + random.slice(4, 8) + ":" +
  random.slice(8, 12) + ":" + random.slice(12, 16) + "::1";
const counters = [
  ["auth-ip", identityHash("auth-ip", ip)],
  ["auth-email", identityHash("auth-email", email)]
];

function mockResponse() {
  return {
    statusCode: null, headers: {}, body: null,
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[String(name).toLowerCase()] = value; },
    end(payload) { this.body = JSON.parse(payload); }
  };
}
async function invokeLogin() {
  const res = mockResponse();
  await login({
    method: "POST",
    body: { email, password: "synthetic-incorrect-password-123" },
    headers: {
      host: "goresume.test.invalid",
      origin: "https://goresume.test.invalid",
      "x-forwarded-proto": "https",
      "x-vercel-forwarded-for": ip
    }
  }, res);
  return res;
}
async function cleanup() {
  // Only test-generated hashed subjects, NEVER broad deletes.
  for (const [bucket, hash] of counters) {
    await supabase("api_rate_limits?bucket=eq." + bucket +
      "&subject_hash=eq." + encodeURIComponent(hash), {
      method: "DELETE", headers: { Prefer: "return=minimal" }
    });
  }
}
async function main() {
  try {
    assert.equal(RULES["auth-email"].limit, 12, "update test when auth-email limit changes");
    for (let attempt = 1; attempt <= 13; attempt++) {
      const res = await invokeLogin();
      if (attempt <= 12) {
        assert.equal(res.statusCode, 401,
          "staging should reject synthetic credentials, not fail closed");
      } else {
        assert.equal(res.statusCode, 429, "13th attempt should be rate limited");
        assert.equal(res.body?.code, "RATE_LIMITED");
        assert.ok(Number(res.headers["retry-after"]) > 0,
          "429 must include a positive Retry-After header");
        assert.ok(Number(res.body?.retryAfterSeconds) > 0,
          "response must expose a positive retryAfterSeconds");
      }
    }
    const rows = await supabase("api_rate_limits?select=hits,bucket&bucket=eq.auth-email" +
      "&subject_hash=eq." + encodeURIComponent(counters[1][1]) + "&limit=1");
    assert.equal(rows?.length, 1, "test email must have one persisted database counter");
    assert.equal(rows[0].hits, 13, "all attempts must use same database limiter window");
    console.log("GO RESUME hosted Supabase HTTP 429 and Retry-After: PASS");
  } finally {
    await cleanup();
  }
}
main().catch(error => {
  // Never print the staging key, request headers, test email or token.
  console.error("Hosted staging rate-limit acceptance failed:", error.message);
  process.exitCode = 1;
});
