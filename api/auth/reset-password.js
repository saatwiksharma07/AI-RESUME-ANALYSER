const { json, validPassword, hashPassword } = require("../_auth");
const { begin } = require("../_otp-request");
const { consume } = require("../_email-otp");
module.exports = async (req, res) => {
  const input = await begin(req, res);
  if (!input) return;
  if (!validPassword(input.body.password)) {
    return json(res, 400, { error: "Use a password of 8 to 256 characters." });
  }
  try {
    // Hash only for a valid code format. Never store or log raw new passwords.
    if (!/^[0-9]{6}$/.test(String(input.body.code || ""))) {
      return json(res, 400, { error: "Invalid or expired code. Request a new code if needed." });
    }
    const passwordHash = await hashPassword(input.body.password);
    if (!await consume(input.email, "reset", input.body.code, passwordHash)) {
      return json(res, 400, { error: "Invalid or expired code. Request a new code if needed." });
    }
    return json(res, 200, { reset: true, message: "Password updated. Sign in with your new password." });
  } catch (_) {
    return json(res, 503, { error: "Unable to reset your password right now." });
  }
};
