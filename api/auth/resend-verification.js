const { json, supabase } = require("../_auth");
const { issue } = require("../_email-otp");
const { begin } = require("../_otp-request");
module.exports = async (req, res) => {
  const input = await begin(req, res);
  if (!input) return;
  try {
    const rows = await supabase("users?select=id,email_verified_at&email=eq." + encodeURIComponent(input.email) + "&limit=1");
    const user = Array.isArray(rows) ? rows[0] : null;
    if (user && !user.email_verified_at) await issue(input.email, user.id, "signup");
    // No email enumeration; cooldown failures use same generic acknowledgement.
    return json(res, 200, { message: "If verification is pending, a new code may have been sent. Check your inbox." });
  } catch (_) {
    return json(res, 200, { message: "If verification is pending, a new code may have been sent. Check your inbox." });
  }
};
