const { json, deleteCurrentSession, clearSessionCookie } = require("../_auth");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  try {
    await deleteCurrentSession(req);
    clearSessionCookie(res);
    return json(res, 200, { loggedOut: true });
  } catch (error) {
    console.error("GO RESUME auth logout error", error);
    clearSessionCookie(res);
    return json(res, 200, { loggedOut: true });
  }
};
