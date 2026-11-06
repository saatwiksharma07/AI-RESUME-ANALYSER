// Multiplex verified-signup and recovery operations through the existing
// login/register serverless functions. This avoids extra functions on Vercel
// Hobby and shares the same origin/body/rate-limit protections.
const { json, supabase, createSession, setSessionCookie, validPassword, hashPassword } = require("./_auth");
const { begin } = require("./_otp-request");
const { issue, consume } = require("./_email-otp");

async function registerOtpAction(req, res, action) {
  const input = await begin(req, res);
  if (!input) return;
  if (action === "resend-verification") {
    try {
      const rows = await supabase("users?select=id,email_verified_at&email=eq." + encodeURIComponent(input.email) + "&limit=1");
      const user = Array.isArray(rows) ? rows[0] : null;
      if (user && !user.email_verified_at) await issue(input.email, user.id, "signup");
    } catch (_) {
      // Preserve a generic response for unknown accounts or email failures.
    }
    return json(res, 200, { message: "If verification is pending, a new code may have been sent. Check your inbox." });
  }
  if (action === "verify-email") {
    try {
      if (!await consume(input.email, "signup", input.body.code)) {
        return json(res, 400, { error: "Invalid or expired code. Request a new code if needed." });
      }
      const rows = await supabase("users?select=id,name,email&email=eq." + encodeURIComponent(input.email) + "&limit=1");
      const user = Array.isArray(rows) ? rows[0] : null;
      if (!user) return json(res, 500, { error: "Unable to finish verification." });
      const session = await createSession(user.id);
      setSessionCookie(res, session.token);
      return json(res, 200, { verified: true, user: { id:user.id,name:user.name,email:user.email } });
    } catch (_) {
      return json(res, 503, { error: "Unable to verify email right now." });
    }
  }
  return json(res, 400, { error: "Invalid authentication action." });
}

async function loginOtpAction(req, res, action) {
  const input = await begin(req, res);
  if (!input) return;
  if (action === "request-password-reset") {
    try {
      const rows = await supabase("users?select=id,email_verified_at&email=eq." + encodeURIComponent(input.email) + "&limit=1");
      const user = Array.isArray(rows) ? rows[0] : null;
      if (user?.email_verified_at) await issue(input.email, user.id, "reset");
    } catch (_) {
      // Do not reveal registered email addresses through provider errors.
    }
    return json(res, 200, { message: "If that email has an account, a reset code may have been sent." });
  }
  if (action === "reset-password") {
    if (!validPassword(input.body.password)) {
      return json(res, 400, { error: "Use a password of 8 to 256 characters." });
    }
    try {
      if (!/^[0-9]{6}$/.test(String(input.body.code || ""))) {
        return json(res, 400, { error: "Invalid or expired code. Request a new code if needed." });
      }
      const passwordHash = await hashPassword(input.body.password);
      if (!await consume(input.email, "reset", input.body.code, passwordHash)) {
        return json(res, 400, { error: "Invalid or expired code. Request a new code if needed." });
      }
      return json(res, 200, { reset: true, message: "Password updated. Sign in with your new password." });
    } catch (_) {
      return json(res, 503, { error: "Unable to reset your password right now." });
    }
  }
  return json(res, 400, { error: "Invalid authentication action." });
}
module.exports = { registerOtpAction, loginOtpAction };
