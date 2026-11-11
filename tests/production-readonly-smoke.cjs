// GO RESUME — read-only production availability and anonymous boundary checks.
// This script never sends cookies, POST, PATCH or DELETE requests. It does
// not register users, upload PDFs, call Gemini or touch any persistent records.
const assert = require("node:assert/strict");

const base = new URL(process.env.GO_RESUME_PRODUCTION_BASE_URL ||
  "https://ai-resume-analyser-two-drab.vercel.app");
assert.equal(base.origin, "https://ai-resume-analyser-two-drab.vercel.app",
  "Production smoke must use the known public application hostname.");
assert.equal(base.pathname, "/", "Production base URL must not contain a path.");
assert.equal(base.search, "", "Production base URL must not include a query.");
assert.equal(base.hash, "", "Production base URL must not include a fragment.");

async function get(path) {
  const url = new URL(path, base);
  assert.equal(url.origin, base.origin);
  assert.equal(url.pathname, path);
  let lastError;
  for (let attempt=0; attempt<3; attempt++) {
    try {
      const response = await fetch(url, {
        method:"GET", redirect:"manual", cache:"no-store",
        headers:{Accept:"text/html, application/json, */*"},
        signal:AbortSignal.timeout(12000)
      });
      if ([502,503,504].includes(response.status) && attempt<2) continue;
      const body = (await response.text()).slice(0,1_000_000);
      return {status:response.status, headers:response.headers, body};
    } catch(error) {
      lastError = error;
      if (attempt===2) break;
    }
  }
  throw new Error("Production GET failed for " + path + ": " + (lastError?.message || "upstream unavailable"));
}

async function main() {
  const pages = [
    ["/frontend/login.html", /id="loginForm"/],
    ["/frontend/history.html", /id="accountDeletionModal"/],
    ["/frontend/privacy.html", /Delete your data/],
    ["/frontend/home.html", /parser\/extractors\/education\.js\?v=4/],
    ["/parser/extractors/education.js", /function findDegree\(text\)/],
    ["/parser/extractors/projects.js", /function isExplicitProjectTitle\(line\)/]
  ];
  for (const [path, marker] of pages) {
    const response = await get(path);
    assert.equal(response.status, 200, path + " must be available over HTTPS");
    assert.match(response.body, marker, path + " is missing expected release content");
    const nosniff = response.headers.get("x-content-type-options") || "";
    assert.match(nosniff, /nosniff/i, path + " must disable MIME sniffing");
    if (path.endsWith(".html")) {
      assert.match(response.headers.get("x-frame-options") || "", /sameorigin/i,
        path + " must prevent unrelated sites from framing it");
    }
    console.log("PASS published page/asset:", path);
  }

  for (const path of ["/api/auth/me","/api/analysis/history"]) {
    const response = await get(path);
    assert.equal(response.status, 401,
      path + " must reject an anonymous cookie-free production request");
    assert.match(response.headers.get("content-type") || "", /application\/json/i,
      path + " must return a safe JSON error");
    assert.match(response.headers.get("cache-control") || "", /no-store/i,
      path + " must never cache authentication/history responses");
    console.log("PASS anonymous access denied:", path);
  }
  console.log("GO RESUME production read-only smoke: PASS (no writes or credentials)");
}

main().catch(error=>{
  console.error("GO RESUME production read-only smoke FAILED:", error.message);
  process.exitCode=1;
});
