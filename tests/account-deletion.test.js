// Fully synthetic, handler-level account deletion safety checks.
// Never connect to hosted Supabase or delete a real account.
const assert = require("node:assert/strict");
const real = require("../api/_auth");
const authPath = require.resolve("../api/_auth");
const ratePath = require.resolve("../api/_rate-limit");
const handlerPath = require.resolve("../api/auth/me");
const current = { id: "test-user-1", name: "Synthetic User", email: "user@example.invalid" };
let signedIn = true, sameOrigin = true, correctPassword = true;
let rateAllowed = true, deleteMatched = true, cookieClears = 0, calls = [];

function json(res, status, body) {
  res.statusCode = status;
  res.body = body;
  return body;
}
require.cache[authPath].exports = {
  ...real, json,
  async getCurrentUser() { return signedIn ? current : null; },
  isSameOriginRequest() { return sameOrigin; },
  async verifyPassword(password, hash) { return correctPassword && password === "strong-password-123" && hash === "scrypt$synthetic"; },
  clearSessionCookie() { cookieClears++; },
  async supabase(path, options = {}) {
    calls.push({ path, options });
    if (path.startsWith("users?select=id,password_hash")) return [{ id: current.id, password_hash: "scrypt$synthetic" }];
    if (options.method === "DELETE") return deleteMatched ? [{ id: current.id }] : [];
    throw Error("Unexpected database operation");
  }
};
require.cache[ratePath] = {
  id: ratePath, filename: ratePath, loaded: true,
  exports: {
    authChecks() { return [["auth-ip", "test-ip"], ["auth-email", current.email]]; },
    async enforceRateLimits(req, res) {
      if (!rateAllowed) { json(res, 429, { error: "Rate limited" }); return false; }
      return true;
    }
  }
};
delete require.cache[handlerPath];
const handler = require("../api/auth/me");
function request(method = "DELETE", body = { password:"strong-password-123", confirmation:"DELETE" }) {
  return { method, headers: { origin:"https://goresume.example.invalid" }, body };
}
function response() {
  return { statusCode:null, body:null, headers:{},
    setHeader(k,v) { this.headers[k]=v; },
    status(code) { this.statusCode=code; return this; },
    end(body) { this.body=JSON.parse(body); }
  };
}
async function run(req) {
  const res = response();
  await handler(req,res);
  return res;
}
async function main() {
  let res = await run(request("GET", null));
  assert.equal(res.statusCode,200);
  assert.deepEqual(res.body.user,current);
  assert.equal(res.body.user.password_hash, undefined);
  assert.equal(calls.length,0,"session inspection must not fetch password hashes");

  res = await run(request("POST"));
  assert.equal(res.statusCode,405);
  assert.equal(res.headers.Allow,"GET, DELETE");

  signedIn=false; calls=[];
  res = await run(request());
  assert.equal(res.statusCode,401);
  assert.equal(calls.length,0);
  signedIn=true;

  sameOrigin=false; calls=[];
  res = await run(request());
  assert.equal(res.statusCode,403);
  assert.equal(calls.length,0);
  sameOrigin=true;

  for (const headers of [{}, {"content-length":"1"}, {"content-length":"garbage"}]) {
    calls=[];
    res = await run({method:"DELETE",headers,body:{password:"strong-password-123",confirmation:"DELETE",padding:"x".repeat(5000)}});
    assert.equal(res.statusCode,413,"overlarge parsed body must be rejected");
    assert.equal(calls.length,0);
  }
  calls=[];
  res = await run(request("DELETE","not json {"));
  assert.equal(res.statusCode,400);
  assert.equal(calls.length,0);

  calls=[];
  res = await run(request("DELETE",{ password:"strong-password-123",confirmation:"delete" }));
  assert.equal(res.statusCode,400,"confirmation phrase is case sensitive");
  assert.equal(calls.length,0);

  calls=[]; correctPassword=false;
  res = await run(request());
  assert.equal(res.statusCode,403);
  assert.equal(calls.some(c=>c.options.method==="DELETE"),false);
  correctPassword=true;

  calls=[]; rateAllowed=false;
  res = await run(request());
  assert.equal(res.statusCode,429);
  assert.equal(calls.length,0);
  rateAllowed=true;

  calls=[]; deleteMatched=false;
  res = await run(request());
  assert.equal(res.statusCode,409,"concurrent account change must abort");
  assert.equal(cookieClears,0);
  deleteMatched=true;

  calls=[];
  res = await run(request("DELETE",{password:"strong-password-123",confirmation:"DELETE",userId:"other-user"}));
  assert.equal(res.statusCode,200);
  assert.deepEqual(res.body,{deleted:true});
  assert.equal(cookieClears,1);
  assert.equal(calls.length,2);
  assert.match(calls[0].path,/users\?select=id,password_hash&id=eq.test-user-1/);
  assert.match(calls[1].path,/^users\?id=eq.test-user-1&password_hash=eq./);
  assert.equal(calls[1].path.includes("other-user"),false,"untrusted user IDs must be ignored");
  assert.equal(calls[1].options.method,"DELETE");
  assert.equal(calls[1].options.headers.Prefer,"return=representation");
  console.log("GO RESUME account deletion authorization, password, rate limit, race and isolation checks: PASS");
}
main().catch(e=>{console.error(e);process.exitCode=1;});
