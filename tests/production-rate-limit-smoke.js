// An explicitly bounded smoke test of LIVE production rate-limit enforcement.
// Uses a fresh non-existent synthetic identity; never creates accounts,
// accesses real user records, or uses production secrets.
const { randomBytes } = require("node:crypto");
const assert = require("node:assert/strict");

const ORIGIN = "https://ai-resume-analyser-two-drab.vercel.app";
const EMAIL = "goresume-smoke-" + randomBytes(12).toString("hex") + "@example.invalid";
const PASSWORD = "synthetic-never-valid-password-2026";
const endpoint = ORIGIN + "/api/auth/login";

async function request(method, path, body) {
  const response = await fetch(ORIGIN + path, {
    method,
    headers: {
      Accept: "application/json",
      ...(method === "POST" ? {
        "Content-Type": "application/json",
        Origin: ORIGIN
      } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    redirect: "manual",
    signal: AbortSignal.timeout(15000)
  });
  let data = {};
  try { data = await response.json(); } catch (_) {}
  return { response, data };
}
async function main() {
  assert.equal(process.env.GO_RESUME_PRODUCTION_RATE_LIMIT_SMOKE, "I_ACKNOWLEDGE_THIS_CALLS_LIVE_PRODUCTION",
    "Explicit live-test acknowledgement is required.");

  const info = await request("GET", "/api/app-url");
  assert.equal(info.response.status, 200, "Production /api/app-url must respond");
  assert.equal(info.data.emailVerificationEnabled, false,
    "Requested regular login must remain active (OTP rollout disabled)");

  for (let attempt = 1; attempt <= 13; attempt++) {
    const { response, data } = await request("POST", "/api/auth/login", {
      email: EMAIL, password: PASSWORD
    });
    const code = response.status;
    if (attempt <= 12) {
      assert.equal(code, 401, "A fresh synthetic invalid login should return 401 on attempt " + attempt);
      assert.equal(response.headers.get("set-cookie"), null, "Invalid sign-in must not set a session");
    } else {
      assert.equal(code, 429, "The 13th synthetic request must be rate-limited");
      assert.equal(data.code, "RATE_LIMITED", "Correct rate-limit response code");
      const retryAfter = Number(response.headers.get("retry-after"));
      assert.ok(Number.isInteger(retryAfter) && retryAfter >= 1 && retryAfter <= 600,
        "Retry-After must be a positive integer, capped at the 10-minute auth window");
      assert.equal(response.headers.get("set-cookie"), null, "429 must not issue a session");
    }
  }
  console.log("GO RESUME live production auth rate limiting: PASS (12 x 401, 1 x 429 + Retry-After, OTP disabled)");
}
main().catch(error => {
  console.error("GO RESUME production rate-limit smoke failed:", error.message);
  process.exitCode = 1;
});
