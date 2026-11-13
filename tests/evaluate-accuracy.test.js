// Check the evaluator's failure path and aggregate metrics using invented data.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const directory = fs.mkdtempSync(path.join(os.tmpdir(), "go-resume-accuracy-"));
try {
  const source = path.join(directory, "incorrect.synthetic.json");
  const text = "Required: Python; UNIQUE_PRIVATE_SENTINEL_314159";
  fs.writeFileSync(source, JSON.stringify({
    dataset_type: "synthetic",
    cases: [{
      text,
      expected: { required: ["java"], preferred: [] }
    }]
  }));
  function check(extra = []) {
    return spawnSync(process.execPath,
      ["tests/evaluate-accuracy.js", "job", source, ...extra],
      { encoding: "utf8", cwd: process.cwd() });
  }
  const report = check();
  assert.equal(report.status, 0, "non-strict evaluation reports mismatches without failing");
  assert.match(report.stdout, /Exact-case agreement: 0\/1/);
  assert.match(report.stdout, /Micro aggregate:.*F1=0\.000.*TP=0 FP=1 FN=1/);
  assert.doesNotMatch(report.stdout + report.stderr, /UNIQUE_PRIVATE_SENTINEL_314159/,
    "raw local job text must never appear in console output");
  const strict = check(["--strict"]);
  assert.equal(strict.status, 1, "strict mode rejects mismatched synthetic fields");
  // Unsupported alternative groups must be visibly excluded from denominators,
  // not silently counted as correct, and never reveal source text in reports.
  fs.writeFileSync(source, JSON.stringify({
    dataset_type: "synthetic",
    cases: [
      { text:"Required: Python", expected:{required:["python"],preferred:[]} },
      { text:"Required: Python or Java UNIQUE_PRIVATE_SENTINEL_314159",
        exclude_reason:"alternative_group" }
    ]
  }));
  const excluded = check();
  assert.equal(excluded.status, 0);
  assert.match(excluded.stdout, /1 scored synthetic cases of 2 total/);
  assert.match(excluded.stdout, /Excluded: 1 .*alternative_group=1/);
  assert.match(excluded.stdout, /Exact-case agreement: 1\/1/);
  assert.doesNotMatch(excluded.stdout + excluded.stderr, /UNIQUE_PRIVATE_SENTINEL_314159/);
  assert.equal(check(["--strict"]).status, 1,
    "strict CI fixtures must not silently pass with excluded cases");
  // Incorrectly labeling an either/or requirement as two independently required
  // skills must fail instead of producing misleading accuracy statistics.
  fs.writeFileSync(source, JSON.stringify({
    dataset_type: "synthetic",
    cases: [{ text:"Required: Python or Java",
      expected:{required:["python","java"],preferred:[]} }]
  }));
  assert.equal(check().status, 2,
    "unexcluded alternative-group requirements must invalidate the benchmark");
  assert.doesNotMatch(check().stderr, /Python or Java/,
    "private JD text must not be repeated in error output");
  fs.writeFileSync(source, JSON.stringify({
    dataset_type: "synthetic",
    cases: [{ text:"Synthetic",exclude_reason:"unrecognized_exclusion" }]
  }));
  assert.equal(check().status, 2, "unknown exclusion reasons must fail closed");
  fs.writeFileSync(source, JSON.stringify({
    dataset_type: "synthetic",
    cases: [{ text:"Synthetic",exclude_reason:"scanned_pdf" }]
  }));
  assert.equal(check().status, 2, "all-excluded datasets cannot report accuracy");
  fs.writeFileSync(source, "{\"dataset_type\":\"synthetic\",\"cases\":[]}");
  const invalid = check();
  assert.equal(invalid.status, 2, "invalid dataset fails without leaking content");
  assert.doesNotMatch(invalid.stderr, /stack|at Object|source/i);
  console.log("GO RESUME accuracy evaluator privacy and negative-metric regressions PASS");
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}
