// Gemini provider error categorization and safe request/response regression.
// External API calls are replaced with deterministic mocks.
const assert = require("node:assert/strict");

process.env.GEMINI_API_KEY = "test-only-not-a-valid-key";
process.env.GEMINI_MODEL = "gemini-2.5-flash";
process.env.GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";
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
      [429, "PROVIDER_RATE_LIMITED"]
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
      return b.store === false && b.model === "gemini-2.5-flash" && b.generation_config?.thinking_level === "low";
    }), "use the selected model with stateless requests");

    // An overloaded primary should immediately try a different model.
    const attempts = [];
    global.fetch = async (_url, options) => {
      const body = JSON.parse(options.body);
      const selected = body.model;
      assert.equal(body.generation_config?.thinking_level, selected.startsWith("gemini-3.") ? "minimal" : "low");
      attempts.push(selected);
      if (selected === "gemini-2.5-flash") {
        return { ok: false, status: 503, async json() { return { error: { status: "UNAVAILABLE" } }; } };
      }
      assert.equal(selected, "gemini-3.5-flash-lite");
      return { ok: true, status: 200, async json() {
        return { steps: [{ type: "model_output", content: [{ text: JSON.stringify({
          headline: "Backup coach", executiveSummary: "Review",
          strengths: [], priorityFixes: [], rewrittenSummary: "Resume evidence",
          bulletRewrites: [], skillGaps: [], thirtyDayPlan: []
        }) }] }] };
      } };
    };
    let fallbackRes = await call();
    assert.equal(fallbackRes.statusCode, 200, "fallback should recover from upstream overload");
    assert.equal(fallbackRes.body.model, "gemini-3.5-flash-lite");
    assert.equal(fallbackRes.body.fallbackUsed, true);
    assert.equal(fallbackRes.body.coaching.headline, "Backup coach");
    assert.deepEqual(attempts, ["gemini-2.5-flash", "gemini-3.5-flash-lite"]);

    // If the backup is also overloaded, fail with the last provider status.
    const failedAttempts = [];
    global.fetch = async (_url, options) => {
      failedAttempts.push(JSON.parse(options.body).model);
      return { ok: false, status: 503, async json() { return { error: { status: "UNAVAILABLE" } }; } };
    };
    fallbackRes = await call();
    assert.equal(fallbackRes.statusCode, 502);
    assert.equal(fallbackRes.body.code, "PROVIDER_TEMPORARILY_UNAVAILABLE");
    assert.equal(fallbackRes.body.providerStatus, 503);
    assert.equal(fallbackRes.body.model, "gemini-3.5-flash-lite");
    assert.deepEqual(failedAttempts, attempts, "must cap attempts and avoid looping endlessly");
    assert.ok(errors.every(e => !JSON.stringify(e).includes("secret upstream diagnostics")), "backup logs must not expose raw responses");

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
    assert.equal(res.body.fallbackUsed, false);

    // An unset deployment model must now choose low-latency Flash-Lite
    // immediately, instead of first hitting the overloaded 3.6 model.
    delete process.env.GEMINI_MODEL;
    delete process.env.GEMINI_FALLBACK_MODEL;
    delete require.cache[require.resolve("../api/ai/analyse")];
    const defaultHandler = require("../api/ai/analyse");
    const defaultRequests = [];
    global.fetch = async (_url, options) => {
      const request = JSON.parse(options.body);
      defaultRequests.push(request);
      return { ok: true, status: 200, async json() {
        return { steps: [{ type: "model_output", content: [{ text: JSON.stringify({
          headline: "Fast review", executiveSummary: "Based on evidence",
          strengths: [], priorityFixes: [], rewrittenSummary: "Summary",
          bulletRewrites: [], skillGaps: [], thirtyDayPlan: []
        }) }] }] };
      } };
    };
    const defaultResponse = response();
    await defaultHandler({ method: "POST", headers: {}, body: {
      evidence: { version: "test", candidate: { name: "Example" } }
    } }, defaultResponse);
    assert.equal(defaultResponse.statusCode, 200);
    assert.equal(defaultResponse.body.model, "gemini-3.5-flash-lite");
    assert.deepEqual(defaultRequests.map(x => x.model), ["gemini-3.5-flash-lite"]);
    assert.equal(defaultRequests[0].generation_config.thinking_level, "minimal");
    console.log("GO RESUME Gemini provider response regressions: PASS");
  } finally {
    global.fetch = originalFetch;
    console.error = originalError;
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
