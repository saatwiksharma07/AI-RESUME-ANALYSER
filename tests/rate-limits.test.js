// Behavioral tests for persistent distributed rate limiting. No real accounts
// or keys. The injected store models the atomic PostgreSQL RPC response.
const assert = require("node:assert/strict");

process.env.GO_RESUME_RATE_LIMIT_ENABLED = "true";
process.env.GO_RESUME_RATE_LIMIT_SALT = "test-only-secret-longer-than-twenty-four-characters";
const { enforceRateLimits, trustedIp, identityHash, RULES, authChecks, aiChecks, mlChecks } = require("../api/_rate-limit");

const records = new Map();
const invoked = [];
async function mockStore(path, options) {
  assert.equal(path, "rpc/consume_go_resume_rate_limit");
  assert.equal(options.method, "POST");
  const req = JSON.parse(options.body);
  invoked.push(req);
  assert.ok(/^[a-f0-9]{64}$/.test(req.p_subject_hash), "only HMAC hashes may be persisted");
  const id = req.p_bucket + ":" + req.p_subject_hash;
  const count = (records.get(id) || 0) + 1;
  records.set(id, count);
  const allowed = count <= req.p_limit;
  return [{ allowed, remaining: Math.max(0, req.p_limit - count), retry_after_seconds: allowed ? 0 : 75 }];
}

function mockResponse() {
  return {
    statusCode: null, headers: {}, body: null,
    status(code) { this.statusCode = code; return this; },
    setHeader(k, v) { this.headers[k] = v; },
    end(content) { this.body = JSON.parse(content); }
  };
}

async function main() {
  const req = { headers: { "x-vercel-forwarded-for": "203.0.113.10", "x-forwarded-for": "spoofed" } };
  assert.equal(trustedIp(req), "203.0.113.10");
  assert.equal(trustedIp({ headers: { "x-forwarded-for": "forged-ip" } }), "unknown",
    "never accept client supplied X-Forwarded-For as an identity");
  assert.equal(identityHash("auth-email", "person@example.invalid").length, 64);
  assert.notEqual(identityHash("auth-email", "person@example.invalid"), identityHash("auth-ip", "person@example.invalid"),
    "domain-separate HMAC hashes");
  assert.deepEqual(authChecks(req, "PERSON@EXAMPLE.INVALID"), [
    ["auth-ip", "203.0.113.10"], ["auth-email", "person@example.invalid"]
  ]);
  assert.deepEqual(aiChecks(req, "user-a"), [["ai-user", "user-a"], ["ai-ip", "203.0.113.10"]]);
  assert.deepEqual(mlChecks("user-a"), [["ml-user", "user-a"]]);

  let res;
  for (let index = 0; index < RULES["auth-email"].limit; index++) {
    res = mockResponse();
    assert.equal(await enforceRateLimits(req, res, [["auth-email", "user-a@example.invalid"]], mockStore), true);
    assert.equal(res.statusCode, null);
  }
  res = mockResponse();
  assert.equal(await enforceRateLimits(req, res, [["auth-email", "user-a@example.invalid"]], mockStore), false);
  assert.equal(res.statusCode, 429);
  assert.equal(res.headers["Retry-After"], "75");
  assert.equal(res.body.code, "RATE_LIMITED");
  assert.equal(res.body.retryAfterSeconds, 75);
  assert.ok(!JSON.stringify(invoked).includes("user-a@example.invalid"), "no raw email in database calls");

  // A second distinct account still has its own counter.
  res = mockResponse();
  assert.equal(await enforceRateLimits(req, res, [["auth-email", "user-b@example.invalid"]], mockStore), true);

  // Enforcing multiple buckets must stop on the first block, before provider usage.
  records.clear();
  let storeCalls = 0;
  const failingStore = async (path, opts) => {
    storeCalls++;
    return mockStore(path, opts);
  };
  records.set("ai-user:" + identityHash("ai-user", "user-a"), RULES["ai-user"].limit);
  res = mockResponse();
  assert.equal(await enforceRateLimits(req, res, aiChecks(req, "user-a"), failingStore), false);
  assert.equal(res.statusCode, 429);
  assert.equal(storeCalls, 1, "do not continue making database calls after denial");

  res = mockResponse();
  assert.equal(await enforceRateLimits(req, res, [["ml-user", "user-a"]], async () => { throw Error("database unavailable"); }), false);
  assert.equal(res.statusCode, 503, "database outages must fail closed when enforcement is enabled");
  assert.equal(res.body.code, "RATE_LIMIT_UNAVAILABLE");
  assert.ok(!JSON.stringify(res.body).includes("database unavailable"), "never leak internal errors");

  res = mockResponse();
  assert.equal(await enforceRateLimits(req, res, [["ai-user", "user-a"]], async () => [{}]), false);
  assert.equal(res.statusCode, 503, "malformed RPC replies must not bypass limits");

  console.log("GO RESUME durable rate limiter behavior: PASS");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
