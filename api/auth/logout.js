const { json, deleteCurrentSession, isSameOriginRequest } = require("../_auth");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  if (!isSameOriginRequest(req)) return json(res, 403, { error: "Cross-origin authentication requests are not allowed." });
  try {
    await deleteCurrentSession(req);
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    res.setHeader("Set-Cookie", [
      `go_resume_session=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax${secure}`,
      `goResumeLinkedIn=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax${secure}`
    ]);
    return json(res, 200, { loggedOut: true });
  } catch (error) {
    console.error("GO RESUME auth logout error", error);
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    res.setHeader("Set-Cookie", [
      `go_resume_session=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax${secure}`,
      `goResumeLinkedIn=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax${secure}`
    ]);
    return json(res, 200, { loggedOut: true });
  }
};