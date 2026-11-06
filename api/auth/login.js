const { enforceRateLimits, trustedIp } = require("../_rate-limit");
const { ENABLED: REQUIRE_EMAIL_VERIFICATION } = require("../_email-otp");
const { loginOtpAction } = require("../_otp-actions");
const { json, supabase, normalizeEmail, validCredentials, verifyPassword, createSession, setSessionCookie, isSameOriginRequest, requestTooLarge } = require("../_auth");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  // Reject cross-origin and oversized requests *before* parsing action payloads.
  if (!isSameOriginRequest(req)) return json(res, 403, { error: "Cross-origin authentication requests are not allowed." });
  if (requestTooLarge(req, 32 * 1024)) return json(res, 413, { error: "Authentication request is too large." });
  let action = "";
  try {
    const payload = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body;
    action = String(payload?.action || "");
  } catch (_) { return json(res, 400, { error: "Invalid request body." }); }
  if (action) {
    if (!["request-password-reset", "reset-password"].includes(action))
      return json(res, 400, { error: "Invalid authentication action." });
    return loginOtpAction(req, res, action);
  }

  if (!await enforceRateLimits(req, res, [["auth-ip", trustedIp(req)]])) return;
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    if (!body || typeof body !== "object" || Array.isArray(body)) return json(res, 400, { error: "Invalid request body." });
    const email = normalizeEmail(body.email);
    if (!await enforceRateLimits(req, res, [["auth-email", email || "missing-email"]])) return;
    const password = String(body.password || "");
    if (!validCredentials(email, password)) return json(res, 400, { error: "Enter a valid email and password of at least 8 characters." });

    const projection = REQUIRE_EMAIL_VERIFICATION ? "id,name,email,password_hash,email_verified_at" : "id,name,email,password_hash";
    const rows = await supabase(`users?select=${projection}&email=eq.${encodeURIComponent(email)}&limit=1`);
    const user = Array.isArray(rows) ? rows[0] : null;
    if (!user || !(await verifyPassword(password, user.password_hash))) return json(res, 401, { error: "Incorrect email or password." });
    if (REQUIRE_EMAIL_VERIFICATION && !user.email_verified_at) {
      return json(res, 403, { code: "EMAIL_NOT_VERIFIED", error: "Verify your email address before signing in." });
    }

    const session = await createSession(user.id);
    setSessionCookie(res, session.token);
    return json(res, 200, { user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    if (error instanceof SyntaxError) return json(res, 400, { error: "Invalid request body." });
    console.error("GO RESUME auth login error", error);
    return json(res, 500, { error: "Unable to sign in right now." });
  }
};