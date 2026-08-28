const { json, getCurrentUser } = require("../_auth");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed" });
  try {
    const user = await getCurrentUser(req);
    if (!user) return json(res, 401, { authenticated: false });
    return json(res, 200, { authenticated: true, user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    console.error("GO RESUME auth me error", error);
    return json(res, 500, { error: "Unable to check the current session." });
  }
};
