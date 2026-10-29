// Exercise the real browser upload controller with a fake PDF.js text layer.
// The test prevents scanned/empty PDFs from producing misleading ATS results.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const messages = [];
let pages = [];
let scoringCalls = 0;
let totalPagesOverride = null;
const fakeFile = {
  slice() {
    return { async arrayBuffer() { return new TextEncoder().encode("%PDF-").buffer; } };
  },
  async arrayBuffer() { return new TextEncoder().encode("%PDF- synthetic fixture").buffer; }
};

const analyzeButton = {
  disabled: false,
  textContent: "",
  classList: { add() {}, remove() {} },
  addEventListener() {}
};
const input = {
  files: [fakeFile],
  addEventListener() {}
};
const document = {
  getElementById(id) {
    if (id === "resumeInput") return input;
    if (id === "analyzeBtn") return analyzeButton;
    return null;
  },
  querySelectorAll() { return []; }
};
const window = {
  innerHeight: 1000,
  addEventListener() {},
  calculateFullATSScoreAsync: async () => { scoringCalls++; return { resumeScore: 100 }; }
};
const pdfjsLib = {
  GlobalWorkerOptions: {},
  getDocument() {
    return {
      promise: Promise.resolve({
        numPages: totalPagesOverride ?? pages.length,
        async getPage(page) {
          return { async getTextContent() {
            return { items: (pages[page - 1] || []).map(str => ({ str })) };
          } };
        }
      })
    };
  }
};
const errors = [];
const ctx = vm.createContext({
  document, window, pdfjsLib,
  alert(message) { messages.push(message); },
  console: { log() {}, warn() {}, error(...args) { errors.push(args); } },
  reconstructPdfLines(items) { return items.map(item => item.str).join(" "); },
  performance: { now() { return 0; } },
  Uint8Array, TextDecoder, TextEncoder, setInterval, clearInterval, setTimeout,
  CustomEvent: class CustomEvent { constructor(type, options) { this.type = type; this.detail = options?.detail; } }
});
vm.runInContext(fs.readFileSync("js/script-v2.js", "utf8"), ctx, { filename: "js/script-v2.js" });
const read = vm.runInContext("readResumePDF", ctx);
const analyze = vm.runInContext("runCompleteAnalysis", ctx);

async function main() {
  pages = [[]];
  await assert.rejects(read(fakeFile), /too little selectable text/i, "image-only PDF should fail cleanly");
  assert.equal(vm.runInContext("resumeText", ctx), "", "failed extraction clears the text cache");

  pages = [[" ", "\n", " "]];
  await assert.rejects(read(fakeFile), /too little selectable text/i, "whitespace-only text layers are unscorable");

  pages = [["Skills: Python"]];
  await assert.rejects(read(fakeFile), /too little selectable text/i, "tiny fragments must not produce a score");

  pages = [["Software Engineer with experience developing Python APIs and backend services", "Education: Bachelor of Technology", "Projects: Resume analysis tool"]];
  const extracted = await read(fakeFile);
  assert.match(extracted, /Python APIs/);
  assert.match(extracted, /Resume analysis tool/);

  totalPagesOverride = 26;
  await assert.rejects(read(fakeFile), /no more than 25 pages/i);
  totalPagesOverride = null;

  const fakeInvalid = {
    ...fakeFile,
    slice() {
      return { async arrayBuffer() { return new TextEncoder().encode("HELLO").buffer; } };
    }
  };
  await assert.rejects(read(fakeInvalid), /not a valid PDF/i);

  // Full analysis must stop before scoring for an unreadable PDF.
  pages = [[]];
  input.files = [fakeFile];
  scoringCalls = 0;
  analyzeButton.disabled = false;
  await analyze();
  assert.equal(scoringCalls, 0, "never generate a misleading ATS score for an unreadable scan");
  assert.match(messages.at(-1), /searchable, text-based PDF/i);
  assert.equal(analyzeButton.disabled, false, "upload UI must recover after the error");
  assert.equal(window.latestATSResult, null);

  console.log("GO RESUME PDF text-layer validation regressions: PASS");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
