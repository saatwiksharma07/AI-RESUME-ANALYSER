const { test, expect } = require("@playwright/test");

// A minimal PDF with an embedded text layer, built without real user data or
// binary fixtures. PDF.js runs in the actual browser under test.
function makePdf(lines) {
  const escapePdf = value => String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
  const positioned = lines.some(line => line && typeof line === "object");
  const stream = positioned
    ? lines.map(item => "BT /F1 12 Tf " + item.x + " " + item.y +
        " Td (" + escapePdf(item.text) + ") Tj ET\n").join("")
    : "BT /F1 12 Tf 45 750 Td\n" +
      lines.map((line, i) => (i ? "0 -22 Td " : "") + "(" + escapePdf(line) + ") Tj").join("\n") +
      "\nET\n";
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
      "Mumbai University",
      "Projects",
      "1. Resume Parser",
      "Built a synthetic document parser for tests",
      "2. Online Voting Portal",
      "Built a synthetic voting proof of concept"
    ])
  });
  await page.locator("#analyzeBtn").click();
  await expect(page.locator("#goResumeAnalysisReport.visible")).toBeVisible();
  await expect(page.locator(".go-resume-print-btn")).toBeVisible();
  const extracted = await page.evaluate(() => window.__syntheticExtractedResume);
  expect(extracted.skills).toEqual(["Python", "C++", "SQL"]);
  expect(extracted.summary).toContain("Backend engineer");
  expect(extracted.education.map(item => item.degree)).toEqual(["Bachelor of Technology"]);
  expect(extracted.projects.map(item => item.title)).toEqual(["Resume Parser", "Online Voting Portal"]);

  await page.evaluate(() => { window.__printCalledForTest = false; window.print = () => { window.__printCalledForTest = true; }; });
  await page.locator(".go-resume-print-btn").click();
  expect(await page.evaluate(() => window.__printCalledForTest)).toBe(true);
  await expect(page.locator("#goResumePrintRoot")).toContainText("GO RESUME — Analysis Report");
  await expect(page.locator("#goResumePrintRoot")).toContainText("ATS Resume Score");
});

test("two-column PDF keeps independent section reading order", async ({ page }) => {
  await mockLocalApis(page, true);
  await page.goto("/frontend/login.html");
  await page.locator("#demoLogin").click();
  await expect(page).toHaveURL(/frontend\/home\.html/);
  await page.waitForFunction(() => Boolean(window.pdfjsLib && window.reconstructPdfLines && window.calculateFullATSScoreAsync));
  await page.evaluate(() => {
    window.calculateFullATSScoreAsync = async data => {
      window.__twoColumnResume = JSON.parse(JSON.stringify(data));
      return {
        resumeScore: 80, careerProfileScore: 77,
        resumeScoreResult: { total: 80, sections: {}, sectionMax: {}, feedback: [] },
        careerProfileResult: { total: 77, sections: {}, sectionMax: {}, grade: "B" },
        feedback: [], githubAnalysis: { available: false, applicable: false }
      };
    };
  });
  const lines = [
    ["Summary", "Skills", 740],
    ["Builder", "Python, SQL", 718],
    ["Projects", "Education", 696],
    ["Resume Scanner", "B.Tech", 674],
    ["Parser tool", "Example College", 652]
  ].flatMap(([left, right, y]) => [
    { text: left, x: 45, y },
    { text: right, x: 330, y }
  ]);
  await page.locator("#resumeInput").setInputFiles({
    name: "two-column-synthetic.pdf", mimeType: "application/pdf",
    buffer: makePdf(lines)
  });
  await page.locator("#analyzeBtn").click();
  await expect(page.locator("#goResumeAnalysisReport.visible")).toBeVisible();
  const extracted = await page.evaluate(() => window.__twoColumnResume);
  if (!extracted.skills.length) {
    // Diagnostics are synthetic fixture data only; never dump real user PDFs.
    const debug = await page.evaluate(async () => {
      const file = document.getElementById("resumeInput").files[0];
      const pdf = await window.pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      const items = (await (await pdf.getPage(1)).getTextContent()).items;
      return {
        items: items.map(item => ({
          text: item.str, x: item.transform?.[4], y: item.transform?.[5], width: item.width
        })),
        readOrder: window.reconstructPdfLines(items)
      };
    });
    console.log("Synthetic two-column PDF diagnostic:", JSON.stringify(debug));
  }
  expect(extracted.skills).toEqual(["Python", "SQL"]);
  expect(extracted.projects.some(project => project.title === "Resume Scanner")).toBe(true);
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


test("Job Match separates required/preferred, ignores negation, and invalidates on edit", async ({ page }) => {
  await mockLocalApis(page, true);
  await page.goto("/frontend/login.html");
  await page.locator("#demoLogin").click();
  await expect(page).toHaveURL(/frontend\/home\.html/);
  await page.waitForFunction(() => Boolean(window.goResumeJobRequirements &&
    window.goResumeEvidence && window.pdfjsLib &&
    window.calculateFullATSScoreAsync && document.getElementById("jobMatchBtn")));

  // The report is synthetic and local. The real parser, Job Match controller,
  // Intelligence Match renderer, and Evidence Bridge remain unmocked.
  await page.evaluate(() => {
    window.calculateFullATSScoreAsync = async () => ({
      resumeScore: 80,
      careerProfileScore: 76,
      resumeScoreResult: { total: 80, sections: {}, sectionMax: {}, feedback: [] },
      careerProfileResult: { total: 76, sections: {}, sectionMax: {}, grade: "B" },
      feedback: [],
      githubAnalysis: { available: false, applicable: false }
    });
  });
  await page.locator("#resumeInput").setInputFiles({
    name: "job-match-synthetic.pdf", mimeType: "application/pdf",
    buffer: makePdf([
      "Synthetic Test Candidate",
      "Summary",
      "Software engineer implementing services",
      "Skills: Python, SQL",
      "Projects",
      "Synthetic Data Platform",
      "Built Python services and reporting tools",
      "Education",
      "B.Tech",
      "Example University"
    ])
  });
  await page.locator("#analyzeBtn").click();
  await expect(page.locator("#goResumeAnalysisReport.visible")).toBeVisible();

  await page.locator("#jobDescriptionInput").fill(
    "Required Skills:\n- Python\n- Docker is not required\n" +
    "Preferred Skills:\n- SQL\nBenefits:\n- Free Kubernetes training"
  );
  await page.locator("#jobMatchBtn").click();
  await expect.poll(async () => page.evaluate(() => {
    const result = window.latestJobMatchResult;
    return result ? { required: result.requiredSkills, preferred: result.preferredSkills } : null;
  })).toEqual({ required: ["python"], preferred: ["sql"] });
  await expect(page.locator("#jobMatchV2 .jv-score span")).toHaveText("Intelligence Match");
  await expect(page.locator("#jobMatchV2 .jv-evidence-score")).toContainText("Evidence Match:");

  // Generate an actual in-memory A4 PDF in Chromium, rather than merely
  // checking that the Print button was clicked. All contents are invented.
  await page.evaluate(() => { window.print = () => {}; });
  await page.locator(".go-resume-print-btn").click();
  await expect(page.locator("#goResumePrintRoot")).toContainText("Target Job Match");
  await expect(page.locator("#goResumePrintRoot")).toContainText("ATS Resume Score");
  await page.emulateMedia({ media: "print" });
  expect(await page.locator("#goResumePrintRoot").evaluate(node =>
    getComputedStyle(node).display)).toBe("block");
  const rendered = await page.pdf({ format: "A4", printBackground: true });
  expect(rendered.subarray(0, 5).toString()).toBe("%PDF-");
  expect(rendered.length).toBeGreaterThan(2000);
  const decoded = await page.evaluate(async encoded => {
    const binary = atob(encoded);
    const doc = await window.pdfjsLib.getDocument({
      data: Uint8Array.from(binary, character => character.charCodeAt(0))
    }).promise;
    const pages = [];
    for (let pageNo = 1; pageNo <= doc.numPages; pageNo++) {
      const content = await (await doc.getPage(pageNo)).getTextContent();
      pages.push(content.items.map(item => item.str).join(" "));
    }
    await doc.destroy();
    return { count: pages.length, text: pages.join(" ") };
  }, rendered.toString("base64"));
  expect(decoded.count).toBeGreaterThanOrEqual(1);
  expect(decoded.count).toBeLessThanOrEqual(8);
  expect(decoded.text).toContain("Analysis Report");
  expect(decoded.text).toContain("Target Job Match");
  expect(decoded.text).toContain("Intelligence Match");
  await page.emulateMedia({ media: "screen" });

  // A complete synthetic JD may contain educational coursework following
  // preferred skills. That content must not inflate preferred-skill counts.
  await page.locator("#jobDescriptionInput").fill(
    "## Required Skills\n- JavaScript\n- Python\n- React\n- Node.js\n- HTML\n- CSS\n- SQL\n- Git\n- REST API\n" +
    "## Preferred Skills\n- TypeScript\n- PostgreSQL\n- MongoDB\n- Docker\n- AWS\n- CI/CD\n- Next.js\n" +
    "## Education and Experience\n- Understanding of data structures and algorithms\n" +
    "## Additional Information\n- Kubernetes is not required"
  );
  await page.locator("#jobMatchBtn").click();
  await expect.poll(async () => page.evaluate(() => {
    const result = window.latestJobMatchResult;
    return result ? {
      requiredCount: result.requiredSkills?.length,
      preferredCount: result.preferredSkills?.length
    } : null;
  })).toEqual({ requiredCount:9, preferredCount:7 });
  await expect(page.locator("#jobMatchV2 .jv-grid .jv-card").first().locator("small"))
    .toContainText("demonstrated");

  // Editing must clear both scores. A negated-only JD stays unscorable even
  // after pressing Analyze again, rather than showing a fabricated percentage.
  await page.locator("#jobDescriptionInput").fill("Required Skills:\n- Docker is not required");
  await expect.poll(async () => page.evaluate(() => window.latestJobMatchResult)).toBeNull();
  await page.locator("#jobMatchBtn").click();
  await expect(page.locator("#jobMatchV2 .jv-score strong")).toHaveText("—");
  await expect(page.locator("#jobMatchV2 .jv-evidence-score")).toHaveText("Evidence Match: unavailable");
  expect(await page.evaluate(() => window.latestJobMatchResult)).toBeNull();
});
