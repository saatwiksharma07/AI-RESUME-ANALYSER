const { json, isSameOriginRequest, requestTooLarge, normalizeEmail } = require("./_auth");
const { enforceRateLimits, trustedIp } = require("./_rate-limit");
const { assertReady } = require("./_email-otp");
async function begin(req, res) {
  if (req.method !== "POST") {
    json(res, 405, { error: "Method not allowed" }); return null;
  }
  if (!isSameOriginRequest(req)) {
    json(res, 403, { error: "Cross-origin authentication requests are not allowed." }); return null;
  }
  if (requestTooLarge(req, 32 * 1024)) {
    json(res, 413, { error: "Authentication request is too large." }); return null;
  }
  try { assertReady(); } catch (_) {
    json(res, 503, { error: "Email verification is not yet available." }); return null;
  }
  if (!await enforceRateLimits(req, res, [["auth-ip", trustedIp(req)]])) return null;
  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  } catch (_) {
    json(res, 400, { error: "Invalid request body." }); return null;
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    json(res, 400, { error: "Invalid request body." }); return null;
  }
  const email = normalizeEmail(body.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    json(res, 400, { error: "Enter a valid email address." }); return null;
  }
  if (!await enforceRateLimits(req, res, [["auth-email", email]])) return null;
  return { body, email };
}
module.exports = { begin };
