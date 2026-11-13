// GO RESUME local accuracy evaluator. Only aggregate metrics are printed.
// This runner does not upload, store, or log raw user-supplied input.
"use strict";
const fs = require("node:fs");
const vm = require("node:vm");
const kind = process.argv[2];
const filename = process.argv[3];
const strict = process.argv.slice(4).includes("--strict");
if (!["job", "resume"].includes(kind) || !filename ||
    process.argv.slice(4).some(flag => flag !== "--strict")) {
  console.error("Usage: node tests/evaluate-accuracy.js job|resume <local-fixtures.json> [--strict]");
  process.exit(2);
}
function loadFixture() {
  if (fs.statSync(filename).size > 2 * 1024 * 1024)
    throw new Error("Dataset exceeds local evaluation size limit (2 MiB)");
  const parsed = JSON.parse(fs.readFileSync(filename, "utf8"));
  if (!parsed || !["synthetic", "permissioned"].includes(parsed.dataset_type) ||
      !Array.isArray(parsed.cases) || parsed.cases.length === 0)
    throw new Error("Expected dataset_type and a nonempty cases array");
  return parsed;
}
function sourceContext(files, seed) {
  const context = vm.createContext(seed);
  for (const file of files)
    vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
  return context;
}
function fromVm(context, expression, value) {
  context.benchmarkInput = value;
  try {
    return JSON.parse(JSON.stringify(vm.runInContext(expression + "(benchmarkInput)", context)));
  } finally {
    delete context.benchmarkInput;
  }
}
function normalizedSet(input) {
  if (!Array.isArray(input) || input.some(s => typeof s !== "string"))
    throw new Error("All expected fields must be arrays of strings");
  return new Set(input.map(x => x.trim().toLowerCase().replace(/\s+/g, " ")).filter(Boolean));
}
function tally(a, b, counts) {
  const expected = normalizedSet(a), actual = normalizedSet(b);
  for (const value of actual) {
    if (expected.has(value)) counts.tp++;
    else counts.fp++;
  }
  for (const value of expected) if (!actual.has(value)) counts.fn++;
  return expected.size === actual.size && [...expected].every(x => actual.has(x));
}
function measures(counts) {
  const { tp, fp, fn } = counts;
  const p = tp + fp ? tp / (tp + fp) : null;
  const r = tp + fn ? tp / (tp + fn) : null;
  // Zero true positives with nonempty labels/predictions is F1=0, not N/A.
  const f1 = 2 * tp + fp + fn ? (2 * tp) / (2 * tp + fp + fn) : null;
  const format = n => n === null ? "N/A" : n.toFixed(3);
  return "P=" + format(p) + " R=" + format(r) + " F1=" + format(f1) +
    " TP=" + tp + " FP=" + fp + " FN=" + fn;
}
try {
  const data = loadFixture();
  const keys = kind === "job" ? ["required", "preferred"] :
    ["summary", "skills", "companies", "roles", "durations", "degrees", "educationYears", "projects"];
  const matrix = Object.fromEntries(keys.map(key => [key, { tp:0, fp:0, fn:0 }]));
  const context = kind === "job" ?
    sourceContext(["job/job-match-requirements.js"], {window:{}}) :
    sourceContext([
      "data/database.js", "parser/parser.js", "parser/extractors/skills.js",
      "parser/extractors/experience.js", "parser/extractors/education.js",
      "parser/extractors/projects.js"
    ], {});
  const allowedSkills = kind === "job" ?
    new Set(JSON.parse(JSON.stringify(context.window.goResumeJobRequirements.knownSkills))) : null;
  let exact = 0;
  let excluded = 0;
  // Explicit exclusions make unsupported evaluation cases visible rather than
  // quietly crediting them as correct or treating them as unexpected failures.
  const reasons = ["alternative_group", "scanned_pdf", "unsupported_layout", "unscorable"];
  const excludedByReason = Object.fromEntries(reasons.map(reason => [reason, 0]));
  for (const entry of data.cases) {
    if (!entry || typeof entry.text !== "string" || entry.text.length > 15000)
      throw new Error("Malformed case or missing text");
    if (Object.prototype.hasOwnProperty.call(entry, "exclude_reason")) {
      if (!reasons.includes(entry.exclude_reason))
        throw new Error("Unknown exclusion reason");
      excluded++;
      excludedByReason[entry.exclude_reason]++;
      continue;
    }
    if (!entry.expected || typeof entry.expected !== "object" ||
        keys.some(key => !Array.isArray(entry.expected[key])))
      throw new Error("Malformed case or missing expected fields");
    if (kind === "job" && keys.some(key =>
      entry.expected[key].some(skill => !allowedSkills.has(skill))))
      throw new Error("Job labels must use the parser's canonical knownSkills");
    let actual;
    if (kind === "job") {
      actual = fromVm(context, "window.goResumeJobRequirements.parse", entry.text);
      if (actual.unsupportedAlternatives)
        throw new Error("Alternative-group job requirements require an explicit exclude_reason");
    } else {
      const exp = fromVm(context, "extractExperience", entry.text);
      const edu = fromVm(context, "extractEducation", entry.text);
      const summary = fromVm(context, "extractSummary", entry.text);
      actual = {
        summary: summary ? [summary] : [],
        skills: fromVm(context, "extractSkills", entry.text),
        companies: exp.map(x => x.company).filter(Boolean),
        roles: exp.map(x => x.role).filter(Boolean),
        durations: exp.map(x => x.duration).filter(Boolean),
        degrees: edu.map(x => x.degree).filter(Boolean),
        educationYears: edu.map(x => x.year).filter(Boolean),
        projects: fromVm(context, "extractProjects", entry.text).map(x => x.title)
      };
    }
    let wholeCase = true;
    for (const key of keys)
      if (!tally(entry.expected[key], actual[key], matrix[key])) wholeCase = false;
    if (wholeCase) exact++;
  }
  const scored = data.cases.length - excluded;
  if (!scored) throw new Error("No scorable cases");
  console.log("GO RESUME " + kind + " accuracy evaluation: " +
    scored + " scored " + data.dataset_type + " cases of " + data.cases.length +
    " total (self-reported dataset type)");
  console.log("Excluded: " + excluded + " (" + reasons
    .map(reason => reason + "=" + excludedByReason[reason]).join(", ") + ")");
  console.log("Exact-case agreement: " + exact + "/" + scored);
  const total = { tp:0, fp:0, fn:0 };
  for (const key of keys) {
    const c = matrix[key];
    console.log(key.padEnd(17) + measures(c));
    for (const metric of ["tp","fp","fn"]) total[metric] += c[metric];
  }
  console.log("Micro aggregate: " + measures(total));
  console.log("Do not interpret synthetic fixtures or self-reported labels as independent real-world accuracy.");
  if (strict && (exact !== scored || excluded > 0)) process.exitCode = 1;
} catch (error) {
  // Do not print raw dataset lines or stack traces containing private content.
  console.error("Evaluation could not complete. Check the local fixture schema, path, and parser dependencies.");
  process.exitCode = 2;
}
