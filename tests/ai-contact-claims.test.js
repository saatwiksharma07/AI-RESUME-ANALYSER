// All data is invented. Gemini is mocked; no provider/network requests.
"use strict";
const assert = require("node:assert/strict");
process.env.GEMINI_API_KEY = "test-only-not-a-valid-key";
process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";
process.env.GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const authPath = require.resolve("../api/_auth");
const auth = require("../api/_auth");
require.cache[authPath].exports = {
  ...auth,
  async getCurrentUser() { return { id: "test-user-contact-guard" }; },
  isSameOriginRequest() { return true; }
};
const handler = require("../api/ai/analyse");
const fakeEmail = "synthetic@example.invalid";
const fakePhone = "+10000000000";
const coaching = {
  headline: "Synthetic coaching",
  executiveSummary: "Project experience",
  strengths: ["Built useful apps"],
  priorityFixes: [
    "Ensure email and phone are included in the resume.",
    "Quantify project outcomes using existing evidence."
  ],
  rewrittenSummary: "Software developer with projects.",
  bulletRewrites: [],
  skillGaps: [],
  thirtyDayPlan: [
    "Audit the contact section to verify email and phone are fully populated.",
    "Describe one project with specific results."
  ]
};
async function call(hasEmail, hasPhone, customBody) {
  const res = {
    statusCode: 0, body: null,
    headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(n) { this.statusCode = n; return this; },
    end(body) { this.body = JSON.parse(body); return this; }
  };
  await handler({ method:"POST", headers:{}, body:customBody || {
    evidence: {
      version:"synthetic",
      candidate:{ name:"Synthetic Applicant", contact:{
        email:hasEmail?fakeEmail:"",
        phone:hasPhone?fakePhone:""
      }},
      derived:{ hasContactEmail:hasEmail, hasContactPhone:hasPhone }
    }
  }},res);
  return res;
}
async function main() {
  const previous = global.fetch;
  let requests = 0;
  try {
    global.fetch = async (_url, options) => {
      requests++;
      const body = JSON.stringify(JSON.parse(options.body));
      assert.ok(!body.includes("embedded@example.invalid"), "embedded email must not be sent");
      assert.ok(!body.includes("+1 (415) 555-0199"), "formatted embedded phone must not be sent");
      assert.ok(!body.includes("+10000000000"), "embedded digit-only phone must not be sent");
      assert.ok(!body.includes(fakeEmail), "provider request must redact direct email");
      assert.ok(!body.includes(fakePhone), "provider request must redact direct phone");
      return { ok:true,status:200,async json() {
        return {steps:[{type:"model_output",content:[{text:JSON.stringify(coaching)}]}]};
      }};
    };
    let r = await call(true,true);
    assert.equal(r.statusCode,200);
    assert.deepEqual(r.body.coaching.priorityFixes,
      ["Quantify project outcomes using existing evidence."],
      "do not claim provided contact details are missing");
    assert.match(r.body.coaching.thirtyDayPlan[0], /Review your existing resume/);
    assert.doesNotMatch(JSON.stringify(r.body.coaching), /Audit the contact section/i);

    r = await call(false,false);
    assert.equal(r.statusCode,200);
    assert.ok(r.body.coaching.priorityFixes.some(x => /email and phone/i.test(x)),
      "genuinely absent contact fields can still be flagged");
    assert.match(r.body.coaching.thirtyDayPlan[0], /Audit the contact section/);
    // Free-text values can contain contact data even when the named contact
    // fields are empty. Both canonical and legacy payloads must redact it.
    r = await call(true, true, {
      evidence: {
        version: "synthetic", candidate: {
          summary: "Built an API in 2026. Email embedded@example.invalid or +1 (415) 555-0199."
        },
        evidence: { projects: [{description:"Call +10000000000 about the 2026 API."}] },
        derivedSignals: {hasContactEmail:true, hasContactPhone:true}
      },
      analysis: { feedback: ["Email embedded@example.invalid is in the draft."] }
    });
    assert.equal(r.statusCode, 200, "canonical evidence with embedded contact data");
    r = await call(false, false, {
      resume: { summary:"Call +10000000000 or embedded@example.invalid about the 2026 API." }
    });
    assert.equal(r.statusCode, 200, "legacy free-text contact redaction");
    assert.equal(requests,4);
    console.log("GO RESUME synthetic contact-presence and free-text redaction PASS");
  } finally {
    global.fetch = previous;
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
