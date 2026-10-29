// Browser-only PDF print integration regression; no external dependencies.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

class Element {
  constructor(tag = "div") {
    this.tagName = tag;
    this.children = [];
    this.textContent = "";
    this.id = "";
    this.className = "";
    this.attributes = {};
    this.handlers = {};
    this.visible = false;
    this.classList = { contains: name => name === "visible" && this.visible };
  }
  appendChild(child) { this.children.push(child); return child; }
  replaceChildren(...children) { this.children = children; }
  insertBefore(child) { this.children.unshift(child); return child; }
  get firstChild() { return this.children[0] || null; }
  setAttribute(name, value) { this.attributes[name] = value; }
  addEventListener(name, handler) { this.handlers[name] = handler; }
  querySelector(selector) {
    if (selector === ".go-resume-print-btn") return this.children.find(x => x.className === "go-resume-print-btn") || null;
    if (selector === "#gaContent .ga-card") return this.hasCoaching ? new Element("div") : null;
    return null;
  }
  cloneNode() {
    const copy = new Element(this.tagName);
    copy.id = this.id;
    copy.className = this.className;
    copy.textContent = this.textContent;
    copy.visible = this.visible;
    copy.children = this.children.map(child => child.cloneNode());
    return copy;
  }
}
const elements = new Map();
const body = new Element("body");
const head = new Element("head");
const realAppend = body.appendChild.bind(body);
body.appendChild = child => { realAppend(child); elements.set(child.id, child); return child; };
const headAppend = head.appendChild.bind(head);
head.appendChild = child => { headAppend(child); elements.set(child.id, child); return child; };
const report = new Element("section");
report.id = "goResumeAnalysisReport";
report.visible = true;
report.textContent = "ATS score 88; skills C++, Python";
elements.set(report.id, report);
const job = new Element("section");
job.id = "jobMatchV2";
job.textContent = "Match score 75";
elements.set(job.id, job);
const coach = new Element("section");
coach.id = "goResumeAICoach";
coach.visible = true;
coach.textContent = "Action plan";
coach.hasCoaching = true;
elements.set(coach.id, coach);
const document = {
  body, head,
  getElementById(id) { return elements.get(id) || null; },
  createElement(tag) { return new Element(tag); }
};
const listeners = {};
let printCalls = 0;
const window = {
  latestJobMatchResult: null,
  addEventListener(name, callback) { listeners[name] = callback; },
  print() { printCalls++; }
};
vm.runInNewContext(fs.readFileSync("frontend/report-export.js", "utf8"), { document, window });
assert.equal(report.children.length, 0, "button is not visible before analysis");
listeners["goResume:analysis-complete"]();
assert.equal(report.children.length, 1);
assert.equal(report.children[0].textContent, "Print / Save as PDF");
assert.equal(report.children[0].attributes["aria-label"], "Print your report or save it as a PDF");
listeners["goResume:analysis-complete"]();
assert.equal(report.children.length, 1, "event should not add duplicate buttons");
report.children[0].handlers.click();
assert.equal(printCalls, 1);
let root = elements.get("goResumePrintRoot");
assert.ok(root, "print-only snapshot should be created on demand");
assert.equal(root.children.length, 4, "report, AI coach, title and methodology note; no unscored job panel");
assert.equal(root.children[1].id, "goResumePrintReport");
assert.equal(root.children[2].id, "goResumePrintAICoach" === root.children[2].id ? "goResumePrintAICoach" : root.children[2].tagName);
// The optional coach is included only when generated.
assert.ok(root.children.some(node => node.id === "goResumePrintAICoach"));
assert.ok(!root.children.some(node => node.id === "goResumePrintJobMatch"));
assert.match(root.children.at(-1).textContent, /not an employer ATS acceptance score/);
listeners.afterprint();
assert.equal(root.children.length, 0, "print copy should be cleared after the dialog");
window.latestJobMatchResult = { score: 75 };
report.children[0].handlers.click();
assert.equal(printCalls, 2);
root = elements.get("goResumePrintRoot");
assert.ok(root.children.some(node => node.id === "goResumePrintJobMatch"));
assert.ok(root.children.some(node => node.id === "goResumePrintAICoach"));
console.log("GO RESUME report print/save-as-PDF regression: PASS");
