const { enforceRateLimits, trustedIp } = require("../_rate-limit");
const { ENABLED: REQUIRE_EMAIL_VERIFICATION, assertReady, issue } = require("../_email-otp");
const { registerOtpAction } = require("../_otp-actions");
const { json, supabase, normalizeEmail, validCredentials, hashPassword, createSession, setSessionCookie, isSameOriginRequest, requestTooLarge } = require("../_auth");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  // Reject cross-origin and oversized requests *before* parsing action payloads.
  if (!isSameOriginRequest(req)) return json(res, 403, { error: "Cross-origin authentication requests are not allowed." });
  if (requestTooLarge(req, 32 * 1024)) return json(res, 413, { error: "Authentication request is too large." });
  // Shared /api/auth/register route for signup, resend and confirmation.
  // Reject unknown actions; do not accidentally create accounts for them.
  let action = "";
  try {
    const payload = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
    action = String(payload?.action || "");
  } catch (_) { return json(res, 400, { error: "Invalid request body." }); }
  if (action) {
    if (!["resend-verification", "verify-email"].includes(action))
      return json(res, 400, { error: "Invalid authentication action." });
    return registerOtpAction(req, res, action);
  }

  if (!await enforceRateLimits(req, res, [["auth-ip", trustedIp(req)]])) return;
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    if (!body || typeof body !== "object" || Array.isArray(body)) return json(res, 400, { error: "Invalid request body." });
    const name = String(body.name || "").trim();
    const email = normalizeEmail(body.email);
    if (!await enforceRateLimits(req, res, [["auth-email", email || "missing-email"]])) return;
    const password = String(body.password || "");
    if (!name || name.length > 100 || !validCredentials(email, password)) return json(res, 400, { error: "Enter a name, valid email, and password of at least 8 characters." });
    const existing = await supabase(`users?select=id&email=eq.${encodeURIComponent(email)}&limit=1`);
    if (Array.isArray(existing) && existing.length) return json(res, 409, { error: "An account already exists for this email." });
    if (REQUIRE_EMAIL_VERIFICATION) {
      try { assertReady(); } catch (_) {
        return json(res, 503, { error: "Email verification is not configured yet." });
      }
    }
    const passwordHash = await hashPassword(password);
    const userFields = { name, email, password_hash: passwordHash };
    if (REQUIRE_EMAIL_VERIFICATION) userFields.email_verified_at = null;
    const created = await supabase("users", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(userFields)
    });
    const user = Array.isArray(created) ? created[0] : null;
    if (!user?.id) return json(res, 500, { error: "Account could not be created." });
    if (REQUIRE_EMAIL_VERIFICATION) {
      try {
        if (!await issue(email, user.id, "signup")) {
          return json(res, 503, { error: "Account created but code delivery is temporarily limited. Request a new verification code shortly." });
        }
      } catch (_) {
        return json(res, 503, { error: "Account created, but email delivery failed. Use Resend verification code to try again." });
      }
      return json(res, 202, { verificationRequired: true, email, message: "Check your inbox for your verification code." });
    }
    const session = await createSession(user.id);
    setSessionCookie(res, session.token);
    return json(res, 201, { user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    if (error instanceof SyntaxError) return json(res, 400, { error: "Invalid request body." });
    if (error?.status === 409 || error?.code === "23505") return json(res, 409, { error: "An account already exists for this email." });
    console.error("GO RESUME auth register error", error);
    return json(res, 500, { error: "Unable to create the account right now." });
  }
};