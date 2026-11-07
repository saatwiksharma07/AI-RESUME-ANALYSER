// Behavioral regression tests for the browser-side Job Match evidence bridge.
// Use a small fake DOM so the real event handlers execute without external dependencies.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function node(children = {}) {
  return {
    textContent: "",
    innerHTML: "",
    querySelector(selector) { return children[selector] || null; },
    appendChild() {}
  };
}

const scoreValue = node();
const scoreLabel = node();
const requiredValue = node();
const requiredMeta = node();
const preferredValue = node();
const preferredMeta = node();
const foot = node();
const status = node();
const requiredCard = node({ strong: requiredValue, small: requiredMeta });
const preferredCard = node({ strong: preferredValue, small: preferredMeta });
const matchChips = node();
const gapChips = node();
const scoreCard = node();
let badge = null;
scoreCard.appendChild = child => { badge = child; };
const box = {
  dataset: {},
  querySelector(selector) {
    if (selector === ".jv-score strong") return scoreValue;
    if (selector === ".jv-score span") return scoreLabel;
    if (selector === ".jv-score") return scoreCard;
    if (selector === ".jv-evidence-score") return badge;
    if (selector === ".jv-foot") return foot;
    return null;
  },
  querySelectorAll(selector) {
    if (selector === ".jv-grid .jv-card") return [requiredCard, preferredCard];
    if (selector === ".jv-columns .jv-panel") {
      return [node({ ".jv-chips": matchChips }), node({ ".jv-chips": gapChips })];
    }
    return [];
  }
};
const input = { value: "", dataset: {}, addEventListener() {} };
const elements = {
  jobDescriptionInput: input,
  jobMatchV2: box,
  jobMatchStatus: status,
  goResumeJobEvidenceScoreStyle: node()
};
const document = {
  readyState: "loading",
  addEventListener() {},
  body: { dataset: { jobMatchEvidenceObserver: "true" } },
  head: { appendChild() {} },
  getElementById(id) { return elements[id] || null; },
  createElement() { return node(); }
};
const listeners = new Map();
const events = [];
let matchCalls = 0;
const inputListeners = new Map();
input.addEventListener = (name, fn) => inputListeners.set(name, fn);
const window = {
  latestJobMatchResult: null,
  goResumeEvidence: {
    model: { version: "test" },
    buildJobEvidence() { return {}; },
    matchJob(job) {
      matchCalls += 1;
      const req = job.requiredSkills;
      const pref = job.preferredSkills;
      return {
        score: this.model.testScore ?? (req.length ? 100 : 50),
        required: { total: req.length, matched: req.length, percentage: req.length ? 100 : null },
        preferred: { total: pref.length, matched: pref.length, percentage: pref.length ? 50 : null },
        matchedSkills: req.concat(pref),
        missingSkills: []
      };
    }
  },
  addEventListener(name, fn) {
    if (!listeners.has(name)) listeners.set(name, []);
    listeners.get(name).push(fn);
  },
  dispatchEvent(event) {
    events.push(event);
    for (const fn of listeners.get(event.type) || []) fn(event);
  }
};
class CustomEvent {
  constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
}
vm.runInNewContext(fs.readFileSync("job/job-match-requirements.js", "utf8"), { window, console }, { filename: "job/job-match-requirements.js" });
vm.runInNewContext(fs.readFileSync("job/job-match-evidence-v11.js", "utf8"), {
  window, document, CustomEvent, console,
  setTimeout() { return 1; },
  MutationObserver: class { observe() {} disconnect() {} }
}, { filename: "job/job-match-evidence-v11.js" });

function renderJob(jd, intelligenceScore) {
  input.value = jd;
  scoreValue.textContent = intelligenceScore + "%";
  scoreLabel.textContent = "Intelligence Match";
  window.latestJobMatchResult = { score: intelligenceScore, jobTitle: "Test role" };
  window.dispatchEvent(new CustomEvent("goResume:job-match-rendered"));
}

renderJob("Seeking a motivated team player with strong communication skills.", 91);
assert.equal(scoreValue.textContent, "—", "No-signal job descriptions must hide the overall score");
assert.equal(scoreLabel.textContent, "Insufficient JD signals");
assert.equal(badge.textContent, "Evidence Match: unavailable");
assert.equal(requiredValue.textContent, "—");
assert.equal(preferredValue.textContent, "—");
assert.equal(window.latestJobMatchResult, null, "An unscorable job must clear the stale match result");
assert.equal(box.dataset.evidenceMatchScore, undefined);
assert.match(status.textContent, /Insufficient JD skill signals/);
assert.equal(events.filter(e => e.type === "goResume:job-match-finalized").at(-1).detail.insufficientSignals, true);

// A fresh render of the same insufficient JD must discard any new numeric
// Intelligence Match and publish a fresh non-scorable final state.
const eventCount = events.length;
scoreValue.textContent = "97%";
window.dispatchEvent(new CustomEvent("goResume:job-match-rendered"));
assert.equal(events.filter(e => e.type === "goResume:job-match-finalized").length, 2);
assert.equal(scoreValue.textContent, "—");
assert.ok(events.length > eventCount);

renderJob("Preferred Skills:\n- Docker", 76);
assert.equal(requiredValue.textContent, "—", "An absent required-skill bucket is N/A, not 100%");
assert.equal(requiredMeta.textContent, "No required skills identified");
assert.equal(preferredValue.textContent, "50%");
assert.equal(box.dataset.evidenceMatchScore, "50");
assert.equal(window.latestJobMatchResult.breakdown.requiredCoverage, null);
assert.equal(window.latestJobMatchResult.breakdown.preferredCoverage, 50);
assert.equal(window.latestJobMatchResult.intelligenceMatchScore, 76);

renderJob("Required Skills:\n- Python", 81);
assert.equal(requiredValue.textContent, "100%");
assert.equal(preferredValue.textContent, "—", "An absent preferred-skill bucket is N/A, not 100%");
assert.equal(preferredMeta.textContent, "No preferred skills identified");
assert.equal(window.latestJobMatchResult.breakdown.preferredCoverage, null);
assert.equal(window.latestJobMatchResult.evidenceMatchScore, 100);

renderJob("Great team player with excellent communication skills.", 88);
assert.equal(window.latestJobMatchResult, null, "Returning to no signals must erase previous scores");
assert.equal(box.dataset.evidenceMatchScore, undefined);
assert.equal(box.dataset.evidenceSource, undefined);
assert.equal(badge.textContent, "Evidence Match: unavailable");
assert.equal(scoreValue.textContent, "—");

// Same JD, fresh Intelligence Match: the bridge must not reuse the old result.
renderJob("Required Skills:\n- Python", 64);
assert.equal(window.latestJobMatchResult.intelligenceMatchScore, 64);
renderJob("Required Skills:\n- Python", 93);
assert.equal(window.latestJobMatchResult.intelligenceMatchScore, 93,
  "fresh renderer output must override the prior cached match");

// One-line headings, explicit phrases, duplicate skills and priority conflicts.
renderJob("Required Skills: Python, SQL\nPreferred: Docker", 82);
assert.equal(requiredValue.textContent, "100%");
assert.equal(preferredValue.textContent, "50%");
assert.equal(window.latestJobMatchResult.requiredSkills.length, 2);
assert.equal(window.latestJobMatchResult.preferredSkills.length, 1);

renderJob("Must have Python\nNice to have Docker", 75);
assert.equal(window.latestJobMatchResult.requiredSkills.length, 1);
assert.equal(window.latestJobMatchResult.preferredSkills.length, 1);

renderJob("Required:\n- Python\n- Python\nPreferred:\n- Python\n- Docker", 68);
assert.equal(window.latestJobMatchResult.requiredSkills.length, 1,
  "duplicate required requirements must not be double-counted");
assert.equal(window.latestJobMatchResult.preferredSkills.length, 1,
  "required skills must take precedence when also listed as preferred");

// Rebuilding evidence for a new resume must invalidate the old match cache.
const beforeRebuild = matchCalls;
window.goResumeEvidence.model = { version: "test", testScore: 23 };
window.dispatchEvent(new CustomEvent("goResume:evidence-ready"));
assert.ok(matchCalls > beforeRebuild, "new resume model must trigger a new evidence calculation");
assert.equal(box.dataset.evidenceMatchScore, "23");
assert.equal(scoreValue.textContent, "—", "old resume Intelligence Match must be invalidated");

// Editing JD invalidates both score sources until the Analyze button is used.
const inputHandler = inputListeners.get("input");
assert.equal(typeof inputHandler, "function");
input.value = "Required Skills:\n- React";
inputHandler();
assert.equal(window.latestJobMatchResult, null);
assert.equal(box.dataset.evidenceMatchScore, undefined);
assert.equal(scoreValue.textContent, "—");
assert.match(status.textContent, /Click Analyze Job Match/);
const beforePending = matchCalls;
window.dispatchEvent(new CustomEvent("goResume:evidence-ready"));
assert.equal(matchCalls, beforePending, "evidence updates must not recompute an unsubmitted edited JD");
renderJob(input.value, 71);
assert.equal(window.latestJobMatchResult.intelligenceMatchScore, 71);
assert.equal(box.dataset.evidenceMatchScore, "23");


// Negated requirements must never become mandatory skills.
renderJob("Required Skills:\n- Python\n- Docker is not required", 88);
assert.deepEqual(Array.from(window.latestJobMatchResult.requiredSkills), ["python"]);
assert.equal(window.latestJobMatchResult.preferredSkills.length, 0);
assert.equal(requiredValue.textContent, "100%");

renderJob("Required Skills:\nPython is not required\nEducation\nBachelors degree preferred", 96);
assert.equal(window.latestJobMatchResult, null, "Negated-only JD cannot produce a skill match");
assert.equal(scoreValue.textContent, "—");

renderJob("Preferred: Docker\nRequired Skills: Python\nBenefits:\n- Free Kubernetes workshops", 79);
assert.deepEqual(Array.from(window.latestJobMatchResult.requiredSkills), ["python"]);
assert.deepEqual(Array.from(window.latestJobMatchResult.preferredSkills), ["docker"]);

renderJob("Required Skills: RESTful APIs, GCP\nNice to have: Kubernetes", 76);
assert.deepEqual(Array.from(window.latestJobMatchResult.requiredSkills), ["gcp", "rest api"]);
assert.deepEqual(Array.from(window.latestJobMatchResult.preferredSkills), ["kubernetes"]);

renderJob("Docker preferred but not required", 67);
assert.equal(window.latestJobMatchResult.requiredSkills.length, 0);
assert.deepEqual(Array.from(window.latestJobMatchResult.preferredSkills), ["docker"]);

console.log("GO RESUME Job Match evidence browser regression: PASS");
