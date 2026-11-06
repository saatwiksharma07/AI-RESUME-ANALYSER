const { json, supabase } = require("../_auth");
const { begin } = require("../_otp-request");
const { issue } = require("../_email-otp");
module.exports = async (req, res) => {
  const input = await begin(req, res);
  if (!input) return;
  try {
    const rows = await supabase("users?select=id,email_verified_at&email=eq." + encodeURIComponent(input.email) + "&limit=1");
    const user = Array.isArray(rows) ? rows[0] : null;
    if (user?.email_verified_at) await issue(input.email, user.id, "reset");
    return json(res, 200, { message: "If that email has an account, a reset code may have been sent." });
  } catch (_) {
    return json(res, 200, { message: "If that email has an account, a reset code may have been sent." });
  }
};
