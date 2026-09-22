const { json, supabase, getCurrentUser, verifyPassword, hashPassword, validPassword, isSameOriginRequest, deleteCurrentSession, createSession, setSessionCookie } = require("../_auth");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed." });
  if (!isSameOriginRequest(req)) return json(res, 403, { error: "Cross-origin account changes are not allowed." });
  if (Number(req.headers?.["content-length"] || 0) > 32 * 1024) return json(res, 413, { error: "Password change request is too large." });

  try {
    const user = await getCurrentUser(req);
    if (!user?.id) return json(res, 401, { error: "You must be signed in." });

    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    if (!body || typeof body !== "object" || Array.isArray(body)) return json(res, 400, { error: "Invalid request body." });

    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");
    const confirmPassword = String(body.confirmPassword || "");

    if (!validPassword(currentPassword) || !validPassword(newPassword)) {
      return json(res, 400, { error: "Passwords must be between 8 and 256 characters." });
    }
    if (newPassword !== confirmPassword) return json(res, 400, { error: "New passwords do not match." });

    const rows = await supabase(`users?select=id,password_hash& id=eq.${encodeURIComponent(user.id)}&limit=1`.replace("& id=", "&id="));
    const account = Array.isArray(rows) ? rows[0] : null;
    if (!account?.password_hash || !(await verifyPassword(currentPassword, account.password_hash))) {
      return json(res, 401, { error: "Your current password is incorrect." });
    }
    if (await verifyPassword(newPassword, account.password_hash)) {
      return json(res, 400, { error: "Choose a new password different from your current password." });
    }

    const passwordHash = await hashPassword(newPassword);
    await supabase(`users?id=eq.${encodeURIComponent(user.id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal", "Content-Type": "application/json" },
      body: JSON.stringify({ password_hash: passwordHash, updated_at: new Date().toISOString() })
    });

    // Rotate the authenticated session and invalidate other active sessions.
    await supabase(`auth_sessions?user_id=eq.${encodeURIComponent(user.id)}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" }
    });
    const session = await createSession(user.id);
    setSessionCookie(res, session.token);

    return json(res, 200, { changed: true, sessionsRotated: true });
  } catch (error) {
    if (error instanceof SyntaxError) return json(res, 400, { error: "Invalid request body." });
    console.error("GO RESUME password change error", error);
    return json(res, 500, { error: "Unable to change your password right now." });
  }
};
