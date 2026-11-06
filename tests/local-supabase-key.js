// Generate a short-lived HS256 JWT for the disposable local Supabase
// Docker stack only, when the CLI does not export legacy role keys.
// Never use this helper with any hosted Supabase environment or production key.
const crypto = require("node:crypto");
const role = process.argv[2];
const secret = process.env.JWT_SECRET;
if (!["service_role", "anon"].includes(role) ||
    process.env.GITHUB_ACTIONS !== "true" ||
    process.env.API_URL !== "http://127.0.0.1:54321" ||
    !secret || secret.length < 32 ||
    process.env.SUPABASE_URL || process.env.SUPABASE_SECRET_KEY) {
  console.error("Refusing to issue role JWT outside isolated CI localhost.");
  process.exit(1);
}
function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}
const header = encode({ alg: "HS256", typ: "JWT" });
const now = Math.floor(Date.now() / 1000);
const payload = encode({ iss: "supabase", role, iat: now, exp: now + 1800 });
const data = header + "." + payload;
const signature = crypto.createHmac("sha256", secret).update(data).digest("base64url");
process.stdout.write(data + "." + signature);
