const { json, supabase, createSession, setSessionCookie } = require("../_auth");
const { consume } = require("../_email-otp");
const { begin } = require("../_otp-request");
module.exports = async (req, res) => {
  const input = await begin(req, res);
  if (!input) return;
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
};
