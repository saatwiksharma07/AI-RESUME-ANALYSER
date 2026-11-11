// Session inspection and password-confirmed account deletion share the same
// Vercel function to avoid introducing another serverless entrypoint.
const {
  json, getCurrentUser, supabase, verifyPassword, clearSessionCookie,
  isSameOriginRequest, requestTooLarge
} = require("../_auth");
const { enforceRateLimits, authChecks } = require("../_rate-limit");

module.exports = async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "DELETE") {
    res.setHeader("Allow", "GET, DELETE");
    return json(res, 405, { error: "Method not allowed" });
  }
  if (req.method === "DELETE") {
    if (!isSameOriginRequest(req))
      return json(res, 403, { error: "Cross-origin account deletion is not allowed." });
    if (requestTooLarge(req, 4 * 1024))
      return json(res, 413, { error: "Account deletion request is too large." });
  }
  try {
    const user = await getCurrentUser(req);
    if (!user) return json(res, 401, { authenticated: false });
    if (req.method === "GET")
      return json(res, 200, { authenticated: true, user: { id: user.id, name: user.name, email: user.email } });

    let body;
    try {
      body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    } catch (_) {
      return json(res, 400, { error: "Invalid request body." });
    }
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        body.confirmation !== "DELETE" || typeof body.password !== "string" ||
        body.password.length < 8 || body.password.length > 256)
      return json(res, 400, { error: "Enter your current password and type DELETE to confirm." });

    // A stolen session must not permit unlimited password guesses.
    if (!await enforceRateLimits(req, res, authChecks(req, user.email))) return;

    const rows = await supabase(`users?select=id,password_hash&id=eq.${encodeURIComponent(user.id)}&limit=1`);
    const account = Array.isArray(rows) ? rows[0] : null;
    if (!account || account.id !== user.id)
      return json(res, 401, { error: "Your session is no longer valid." });
    if (!await verifyPassword(body.password, account.password_hash))
      return json(res, 403, { error: "Incorrect current password." });

    // Match both the authenticated ID and verified password-hash snapshot.
    // ON DELETE CASCADE removes sessions, history, and LinkedIn connections.
    // This is intentionally impossible to invoke with an arbitrary account ID.
    const removed = await supabase(
      `users?id=eq.${encodeURIComponent(user.id)}&password_hash=eq.${encodeURIComponent(account.password_hash)}&select=id`,
      { method: "DELETE", headers: { Prefer: "return=representation" } }
    );
    if (!Array.isArray(removed) || removed.length !== 1 || removed[0]?.id !== user.id)
      return json(res, 409, { error: "Account changed; please sign in again and retry." });

    clearSessionCookie(res);
    return json(res, 200, { deleted: true });
  } catch (error) {
    console.error("GO RESUME account endpoint error", error);
    return json(res, 500, { error: "Unable to process your account request." });
  }
};
