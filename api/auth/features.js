const { json } = require("../_auth");
const { ready } = require("../_email-otp");
module.exports = async function handler(req, res) {
  if (req.method !== "GET") return json(res, 405, { error: "Method not allowed" });
  return json(res, 200, { emailVerificationEnabled: ready() });
};
