// Synthetic and local-only LinkedIn error/URL privacy checks.
// No LinkedIn login, consent, network request or real identity is involved.
"use strict";
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const vm = require("node:vm");

const secret = "synthetic-oauth-state-secret-not-production";
const sentinel = "RAW_LINKEDIN_SECRET_SENTINEL";
const logs = [];
const source = fs.readFileSync("api/linkedin/callback.js", "utf8")
  .replace(/^import crypto from "node:crypto";\s*$/m, "")
  .replace(/^import auth from "..\/_auth.js";\s*$/m, "")
  .replace("export default async function handler", "async function handler");
assert.ok(!/\bexport default\b/.test(source), "callback source must load into isolated VM");
const context = vm.createContext({
  crypto, Buffer, URL, URLSearchParams, Date, setTimeout, clearTimeout,
  process: {env: {
    GO_RESUME_SESSION_SECRET: secret,
    LINKEDIN_CLIENT_ID: "test-app",
    LINKEDIN_CLIENT_SECRET: "not-a-real-secret",
    LINKEDIN_REDIRECT_URI: "https://example.invalid/api/linkedin/callback"
  }},
  auth: {
    async getCurrentUser() { return {id:"synthetic-user"}; },
    async supabase() { throw new Error("unexpected database request"); }
  },
  fetch: async () => { throw new Error(sentinel); },
  console: { error(...items) {
    logs.push(items.map(item => String(item?.message || (typeof item === "string" ? item : JSON.stringify(item)))).join(" "));
  }}
});
vm.runInContext(source + "\n;globalThis.oauthTest = {handler, explainTokenError, friendlyError};", context, {
  filename:"api/linkedin/callback.js"
});
const oauth = context.oauthTest;

function response() {
  return {
    location:"", statusCode:0,
    setHeader() {},
    redirect(code,location) { this.statusCode=code; this.location=location; return this; }
  };
}
async function main() {
  assert.equal(oauth.friendlyError("access_denied with " + sentinel),
    "LinkedIn authorization was cancelled.");
  assert.ok(!oauth.friendlyError(sentinel).includes(sentinel),
    "provider callback descriptions must not reach browser redirects");
  assert.ok(!oauth.explainTokenError({error_description:sentinel}, 400).includes(sentinel),
    "unknown raw token errors must not reach browser URLs");
  assert.match(oauth.explainTokenError({error_description:"invalid_redirect_uri"}, 400), /redirect URI/i);

  const data = Buffer.from(JSON.stringify({
    userId:"synthetic-user",origin:"https://example.invalid",
    exp:Date.now()+120000
  })).toString("base64url");
  const state = data + "." + crypto.createHmac("sha256",secret).update(data).digest("base64url");
  const redirect = response();
  await oauth.handler({
    query:{code:"fictional-code", state},
    headers:{host:"example.invalid", "x-forwarded-proto":"https"}
  },redirect);
  assert.equal(redirect.statusCode,302);
  assert.match(redirect.location,/linkedin=error/);
  assert.ok(!redirect.location.includes(sentinel), "exception text must not reach redirect URLs");
  assert.ok(!logs.join(" ").includes(sentinel), "exception text must not reach operator logs");

  const denied = response();
  await oauth.handler({
    query:{error:"access_denied", error_description:sentinel},
    headers:{
      host:"attacker.invalid", "x-forwarded-host":"attacker.invalid",
      "x-forwarded-proto":"https"
    }
  },denied);
  assert.equal(denied.statusCode,302);
  assert.ok(!denied.location.includes(sentinel));
  assert.ok(denied.location.startsWith("https://example.invalid/frontend/home.html?"),
    "a forged Host header must not control OAuth callback redirect origin");
  console.log("GO RESUME LinkedIn OAuth error redaction: PASS (synthetic only)");
}
main().catch(error => { console.error(error); process.exitCode=1; });
