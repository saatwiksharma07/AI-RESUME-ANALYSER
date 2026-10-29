const { test, expect } = require("@playwright/test");

// A minimal PDF with an embedded text layer, built without real user data or
// binary fixtures. PDF.js runs in the actual browser under test.
function makePdf(lines) {
  const escaped = lines.map(value => String(value).replace(/[\\()]/g, "\\$&"));
  const commands = escaped.map((line, i) =>
    (i ? "0 -22 Td " : "") + "(" + line + ") Tj").join("\n");
  const stream = "BT /F1 12 Tf 45 750 Td\n" + commands + "\nET\n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    "<< /Length " + Buffer.byteLength(stream) + " >>\nstream\n" + stream + "endstream",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
  ];
  let data = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(data));
    data += (index + 1) + " 0 obj\n" + object + "\nendobj\n";
  }
  const start = Buffer.byteLength(data);
  data += "xref\n0 " + (objects.length + 1) + "\n0000000000 65535 f \n";
  for (const offset of offsets.slice(1)) {
    data += String(offset).padStart(10, "0") + " 00000 n \n";
  }
  data += "trailer\n<< /Size " + (objects.length + 1) + " /Root 1 0 R >>\nstartxref\n" + start + "\n%%EOF\n";
  return Buffer.from(data, "utf8");
}

async function mockLocalApis(page, signedIn) {
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    let response = {};
    let status = 200;
    if (url.pathname === "/api/app-url") response = { origin: "http://127.0.0.1:4173" };
    else if (url.pathname === "/api/auth/me") response = signedIn
      ? { authenticated: true, user: { id: "synthetic-user", name: "Synthetic Tester", email: "test@example.invalid" } }
      : { authenticated: false };
    else if (url.pathname === "/api/linkedin/me") response = { connected: false };
    else if (url.pathname === "/api/ml/career-intelligence") response = { available: false, predictions: [] };
    else if (url.pathname === "/api/analysis/history") response = route.request().method() === "POST"
      ? { analysis: { id: "11111111-1111-4111-8111-111111111111" } }
      : { analyses: [] };
    else if (url.pathname === "/api/auth/logout") response = { loggedOut: true };
    else { status = 404; response = { error: "Synthetic test endpoint not configured" }; }
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(response) });
  });
}

test("unregistered visitors are redirected to sign-in", async ({ page }) => {
  await mockLocalApis(page, false);
  await page.goto("/frontend/home.html");
  await expect(page).toHaveURL(/frontend\/login\.html/);
  await expect(page.locator("#loginForm")).toBeVisible();
});

test("demo user can analyse a text-based PDF and print the report", async ({ page }) => {
  await mockLocalApis(page, true);
  await page.goto("/frontend/login.html");
  await page.locator("#demoLogin").click();
  await expect(page).toHaveURL(/frontend\/home\.html/);
  await expect(page.locator("#upload")).toBeVisible();
  await page.waitForFunction(() => Boolean(window.pdfjsLib && window.reconstructPdfLines && window.calculateFullATSScoreAsync));
  await page.evaluate(() => {
    window.calculateFullATSScoreAsync = async data => {
      window.__syntheticExtractedResume = JSON.parse(JSON.stringify(data));
      return {
        resumeScore: 82,
        careerProfileScore: 78,
        resumeScoreResult: { total: 82, sections: { skills: 20 }, sectionMax: { skills: 25 }, feedback: [] },
        careerProfileResult: { total: 78, grade: "B", status: "Analysis complete", sections: { skills: 19 }, sectionMax: { skills: 25 } },
        feedback: ["Keep skill descriptions evidence-based."],
        githubAnalysis: { available: false, verified: false, applicable: false },
        profile: { label: "Technology" }
      };
    };
  });
  await page.locator("#resumeInput").setInputFiles({
    name: "synthetic-resume.pdf", mimeType: "application/pdf",
    buffer: makePdf([
      "Synthetic Test Candidate",
      "Summary",
      "Backend engineer building Python and SQL tools",
      "Technical Skills: Python, C++, SQL",
      "Education",
      "Bachelor of Technology",
      "Example University",
      "Projects",
      "Resume Parser",
      "Built a synthetic document parser for tests"
    ])
  });
  await page.locator("#analyzeBtn").click();
  await expect(page.locator("#goResumeAnalysisReport.visible")).toBeVisible();
  await expect(page.locator(".go-resume-print-btn")).toBeVisible();
  const extracted = await page.evaluate(() => window.__syntheticExtractedResume);
  expect(extracted.skills).toEqual(["Python", "C++", "SQL"]);
  expect(extracted.summary).toContain("Backend engineer");

  await page.evaluate(() => { window.__printCalledForTest = false; window.print = () => { window.__printCalledForTest = true; }; });
  await page.locator(".go-resume-print-btn").click();
  expect(await page.evaluate(() => window.__printCalledForTest)).toBe(true);
  await expect(page.locator("#goResumePrintRoot")).toContainText("GO RESUME — Analysis Report");
  await expect(page.locator("#goResumePrintRoot")).toContainText("ATS Resume Score");
});

test("an image-only PDF never receives an ATS score", async ({ page }) => {
  await mockLocalApis(page, true);
  await page.goto("/frontend/login.html");
  await page.locator("#demoLogin").click();
  await expect(page).toHaveURL(/frontend\/home\.html/);
  await page.waitForFunction(() => Boolean(window.pdfjsLib && window.reconstructPdfLines));
  await page.locator("#resumeInput").setInputFiles({
    name: "synthetic-image-only.pdf", mimeType: "application/pdf",
    buffer: makePdf([])
  });
  const message = page.waitForEvent("dialog");
  await page.locator("#analyzeBtn").click();
  const alert = await message;
  expect(alert.message()).toContain("too little selectable text");
  await alert.accept();
  await expect(page.locator("#goResumeAnalysisReport.visible")).toHaveCount(0);
  await expect(page.locator("#analyzeBtn")).toBeEnabled();
});
