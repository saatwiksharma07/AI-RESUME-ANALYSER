// Gemini provider error categorization and safe request/response regression.
// External API calls are replaced with deterministic mocks.
const assert = require("node:assert/strict");

process.env.GEMINI_API_KEY = "test-only-not-a-valid-key";
process.env.GEMINI_MODEL = "gemini-2.5-flash";
const authPath = require.resolve("../api/_auth");
const existingAuth = require("../api/_auth");
require.cache[authPath].exports = {
  ...existingAuth,
  async getCurrentUser() { return { id: "test-user" }; },
  isSameOriginRequest() { return true; }
};
const handler = require("../api/ai/analyse");

function response() {
  return {
    headers: {},
    setHeader(key, value) { this.headers[key] = value; },
    status(code) { this.statusCode = code; return this; },
    end(value) { this.body = JSON.parse(value); return this; }
  };
}

async function call() {
  const res = response();
  await handler({ method: "POST", headers: {}, body: { evidence: { version: "test", candidate: { name: "A" } } } }, res);
  return res;
}

async function main() {
  const originalFetch = global.fetch;
  const originalError = console.error;
  const errors = [];
  let sent = [];
  console.error = (...args) => { errors.push(args); };
  try {
    for (const [status, code] of [
      [400, "PROVIDER_BAD_REQUEST"],
      [401, "PROVIDER_ACCESS_DENIED"],
      [403, "PROVIDER_ACCESS_DENIED"],
      [404, "PROVIDER_MODEL_UNAVAILABLE"],
      [429, "PROVIDER_RATE_LIMITED"],
      [503, "PROVIDER_TEMPORARILY_UNAVAILABLE"]
    ]) {
      global.fetch = async (_url, options) => {
        sent.push({ url: _url, options });
        return { ok: false, status, async json() { return { error: { status: "UPSTREAM_TEST", message: "secret upstream diagnostics" } }; } };
      };
      const res = await call();
      assert.equal(res.statusCode, 502);
      assert.equal(res.body.providerStatus, status);
      assert.equal(res.body.code, code);
      assert.equal(res.body.model, "gemini-2.5-flash", "respect explicit model configuration");
      assert.ok(!JSON.stringify(res.body).includes("secret upstream diagnostics"), "never reveal provider raw details to the browser");
    }
    assert.ok(errors.every(e => !JSON.stringify(e).includes("secret upstream diagnostics")), "logs must exclude the raw provider error");
    assert.ok(sent.every(entry => {
      const b = JSON.parse(entry.options.body);
      return b.store === false && b.model === "gemini-2.5-flash";
    }), "use the selected model with stateless requests");

    global.fetch = async () => ({
      ok: true,
      status: 200,
      async json() {
        return {
          steps: [{
            type: "model_output",
            content: [{ type: "text", text: JSON.stringify({
              headline: "Improve your summary",
              executiveSummary: "Resume review",
              strengths: ["Clear project evidence"],
              priorityFixes: ["Clarify role"],
              rewrittenSummary: "Developer with project experience",
              bulletRewrites: [],
              skillGaps: [],
              thirtyDayPlan: ["Review project evidence"]
            }) }]
          }]
        };
      }
    });
    const res = await call();
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.coaching.headline, "Improve your summary");
    assert.equal(res.body.model, "gemini-2.5-flash");
    console.log("GO RESUME Gemini provider response regressions: PASS");
  } finally {
    global.fetch = originalFetch;
    console.error = originalError;
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
