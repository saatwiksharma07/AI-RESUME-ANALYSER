// Opt-in email ownership verification. No OTP, email API key or password is
// exposed to the browser, stored in plain text, or logged.
const crypto = require("node:crypto");
const { supabase, normalizeEmail } = require("./_auth");

const ENABLED = process.env.GO_RESUME_EMAIL_VERIFICATION_ENABLED === "true";
function configured() {
  const secret = process.env.GO_RESUME_OTP_SECRET || process.env.GO_RESUME_SESSION_SECRET || "";
  const sender = process.env.GO_RESUME_EMAIL_FROM || "";
  return process.env.GO_RESUME_RATE_LIMIT_ENABLED === "true" &&
    secret.trim().length >= 32 &&
    Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim()) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender);
}
function ready() { return ENABLED && configured(); }
function assertReady() {
  if (!ready()) {
    const error = new Error("Email verification is not configured");
    error.status = 503;
    throw error;
  }
}
function codeHash(email, purpose, code) {
  const secret = process.env.GO_RESUME_OTP_SECRET || process.env.GO_RESUME_SESSION_SECRET || "";
  if (secret.length < 32) throw Error("Missing strong OTP secret");
  return crypto.createHmac("sha256", secret)
    .update("go-resume-email-otp-v1\0")
    .update(normalizeEmail(email)).update("\0")
    .update(purpose).update("\0").update(String(code)).digest("hex");
}
async function rpc(name, body) {
  const result = await supabase("rpc/" + name, {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(body)
  });
  if (typeof result !== "boolean") throw Error("Invalid email verification RPC result");
  return result;
}
async function sendEmail(to, code, purpose) {
  assertReady();
  const subject = purpose === "signup" ? "Verify your GO RESUME email" : "Reset your GO RESUME password";
  const message = purpose === "signup"
    ? "Use this code to activate your GO RESUME account."
    : "Use this code to reset your GO RESUME password. If you did not request this, ignore this email.";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: "Bearer " + process.env.RESEND_API_KEY,
      "Content-Type": "application/json",
      "User-Agent": "go-resume/1.0"
    },
    body: JSON.stringify({
      from: "GO RESUME <" + process.env.GO_RESUME_EMAIL_FROM + ">",
      to: [to], subject,
      text: message + "\n\n" + code + "\n\nExpires in 10 minutes. Never share this code."
    })
  });
  if (!response.ok) throw Error("Email delivery unavailable");
}
async function issue(email, userId, purpose) {
  assertReady();
  const code = String(crypto.randomInt(100000, 1000000));
  const accepted = await rpc("issue_go_resume_email_challenge", {
    p_email: normalizeEmail(email),
    p_user_id: userId,
    p_purpose: purpose,
    p_code_hash: codeHash(email, purpose, code)
  });
  if (!accepted) return false;
  await sendEmail(email, code, purpose);
  return true;
}
async function consume(email, purpose, code, passwordHash = null) {
  assertReady();
  if (!/^[0-9]{6}$/.test(String(code))) return false;
  return rpc("finish_go_resume_email_challenge", {
    p_email: normalizeEmail(email),
    p_purpose: purpose,
    p_code_hash: codeHash(email, purpose, code),
    p_password_hash: passwordHash
  });
}
module.exports = { ENABLED, ready, assertReady, issue, consume, codeHash };
