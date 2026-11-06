// Actual opt-in email signup and recovery using the disposable Supabase CLI
// PostgreSQL+PostgREST stack. Outbound Resend is mocked; never contacts an
// external mail API, production Supabase project or real user address.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

if (process.env.GO_RESUME_TEST_LOCAL !== "I_CONFIRM_THIS_IS_A_LOCAL_SUPABASE_STACK" ||
    process.env.GO_RESUME_TEST_ISOLATED !== "I_CONFIRM_THIS_SUPABASE_PROJECT_IS_DISPOSABLE" ||
    process.env.GO_RESUME_TEST_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    !process.env.GO_RESUME_TEST_SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_URL || process.env.SUPABASE_SECRET_KEY) {
  throw Error("Refusing email OTP tests without the disposable loopback Supabase stack.");
}

process.env.SUPABASE_URL = process.env.GO_RESUME_TEST_SUPABASE_URL;
process.env.SUPABASE_SECRET_KEY = process.env.GO_RESUME_TEST_SUPABASE_SECRET_KEY;
process.env.GO_RESUME_EMAIL_VERIFICATION_ENABLED = "true";
process.env.GO_RESUME_RATE_LIMIT_ENABLED = "true";
process.env.GO_RESUME_RATE_LIMIT_SALT = "only-local-email-otp-tests-rate-limiter-secret-2026";
process.env.GO_RESUME_OTP_SECRET = "only-local-email-otp-test-code-hashing-secret-2026";
process.env.GO_RESUME_EMAIL_FROM = "no-reply@example.invalid";
process.env.RESEND_API_KEY = "re_fake_local_test_only";

const originalFetch = global.fetch;
const outbox = [];
global.fetch = async (url, options) => {
  if (String(url) === "https://api.resend.com/emails") {
    const email = JSON.parse(options.body);
    assert.equal(options.headers.Authorization, "Bearer " + process.env.RESEND_API_KEY);
    outbox.push(email);
    return new Response(JSON.stringify({ id: crypto.randomUUID() }), {
      status: 200, headers: { "Content-Type": "application/json" }
    });
  }
  return originalFetch(url, options);
};

const { supabase } = require("../api/_auth");
const register = require("../api/auth/register");
const login = require("../api/auth/login");
const me = require("../api/auth/me");
const verify = register;
const resend = register;
const requestReset = login;
const reset = login;
const { ready } = require("../api/_email-otp");

function response() {
  return {
    statusCode: null, headers: {}, body: null,
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[String(name).toLowerCase()] = value; },
    end(data) { this.body = JSON.parse(data); }
  };
}
async function invoke(handler, method, body = {}, cookie = "") {
  const res = response();
  await handler({
    method, body,
    headers: {
      host: "goresume.test.invalid",
      origin: "https://goresume.test.invalid",
      "x-forwarded-proto": "https",
      "x-vercel-forwarded-for": "198.51.100.87",
      cookie
    }
  }, res);
  return res;
}
function codeFrom(message) {
  const code = /\n\n([0-9]{6})\n\n/.exec(message.text);
  assert.ok(code, "a six-digit OTP was sent to the mock inbox");
  return code[1];
}

const email = "otp-" + crypto.randomBytes(12).toString("hex") + "@example.invalid";
const password = "Original-password-2026";
const newPassword = "Updated-password-2026";
let userId;
async function run() {
  try {
    assert.equal(ready(), true);
    let r;

    r = await invoke(register, "POST", { name: "Email OTP Test", email, password });
    assert.equal(r.statusCode, 202, "registration must require verification");
    assert.equal(r.body.verificationRequired, true);
    assert.equal(r.headers["set-cookie"], undefined, "unverified signup must not receive a session");
    assert.equal(outbox.length, 1);
    const signupCode = codeFrom(outbox[0]);

    const users = await supabase("users?select=id,email_verified_at&email=eq." +
      encodeURIComponent(email) + "&limit=1");
    assert.equal(users.length, 1);
    userId = users[0].id;
    assert.equal(users[0].email_verified_at, null, "new account must start unverified");

    r = await invoke(login, "POST", { email, password });
    assert.equal(r.statusCode, 403, "correct password alone must not open workspace");
    assert.equal(r.body.code, "EMAIL_NOT_VERIFIED");

    r = await invoke(resend, "POST", { action: "resend-verification", email });
    assert.equal(r.statusCode, 200);
    assert.equal(outbox.length, 1, "resend cooldown prevents immediate second email");

    r = await invoke(verify, "POST", { action: "verify-email", email, code: "000000" === signupCode ? "999999" : "000000" });
    assert.equal(r.statusCode, 400);
    r = await invoke(verify, "POST", { action: "verify-email", email, code: signupCode });
    assert.equal(r.statusCode, 200, "correct code must activate account");
    const cookie = r.headers["set-cookie"].split(";")[0];
    r = await invoke(me, "GET", {}, cookie);
    assert.equal(r.statusCode, 200, "verified session accepted");

    r = await invoke(verify, "POST", { action: "verify-email", email, code: signupCode });
    assert.equal(r.statusCode, 400, "OTP replay must fail");

    r = await invoke(requestReset, "POST", { action: "request-password-reset", email: "not-registered-" + email });
    assert.equal(r.statusCode, 200, "unknown reset email gets generic response");
    assert.equal(outbox.length, 1, "unknown reset email must not send a message");
    r = await invoke(requestReset, "POST", { action: "request-password-reset", email });
    assert.equal(r.statusCode, 200);
    assert.equal(outbox.length, 2);
    const resetCode = codeFrom(outbox[1]);

    r = await invoke(reset, "POST", { action: "reset-password", email, code: "000000" === resetCode ? "999999" : "000000", password: newPassword });
    assert.equal(r.statusCode, 400, "incorrect reset code must fail");
    r = await invoke(reset, "POST", { action: "reset-password", email, code: resetCode, password: newPassword });
    assert.equal(r.statusCode, 200, "correct code must reset password atomically");

    r = await invoke(me, "GET", {}, cookie);
    assert.equal(r.statusCode, 401, "password reset must revoke old sessions");
    r = await invoke(login, "POST", { email, password });
    assert.equal(r.statusCode, 401, "old password must fail");
    r = await invoke(login, "POST", { email, password: newPassword });
    assert.equal(r.statusCode, 200, "new password must work");
    r = await invoke(reset, "POST", { action: "reset-password", email, code: resetCode, password });
    assert.equal(r.statusCode, 400, "password reset OTP replay must fail");
    console.log("GO RESUME real local email verification and password reset: PASS");
  } finally {
    if (userId) {
      await supabase("users?id=eq." + encodeURIComponent(userId), {
        method: "DELETE", headers: { Prefer: "return=minimal" }
      });
    }
  }
}
run().catch(error => {
  console.error("GO RESUME local OTP test failed:", error.message);
  process.exitCode = 1;
});
