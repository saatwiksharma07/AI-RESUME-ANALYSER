const { test, expect } = require("@playwright/test");
const { randomBytes } = require("node:crypto");

// Real production Chromium acceptance. Only synthetic data is submitted;
// a uniquely generated account is removed after every attempt.
const ORIGIN = "https://ai-resume-analyser-two-drab.vercel.app";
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


test("production signed-in user can upload, match, review history and delete account", async ({ page }) => {
  test.setTimeout(180000);
  const marker = randomBytes(8).toString("hex");
  const email = "goresume-browser-ci-" + marker + "@example.invalid";
  const password = "SyntheticRelease!" + randomBytes(12).toString("hex");
  const api = page.context().request;
  const headers = { Origin: ORIGIN };
  let registeredOrAttempted = false, removed = false;
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(String(error.message).slice(0,200)));
  console.log("Production browser synthetic marker:", marker);

  async function cleanup() {
    if (!registeredOrAttempted || removed) return;
    let response = await api.delete(ORIGIN + "/api/auth/me", {
      headers, data:{password,confirmation:"DELETE"}, timeout:20000
    });
    if (response.status() === 401) {
      const login = await api.post(ORIGIN + "/api/auth/login", {
        headers, data:{email,password}, timeout:20000
      });
      if (login.status() === 401) return; // account never existed
      expect(login.status(),"cleanup re-authentication").toBe(200);
      response = await api.delete(ORIGIN + "/api/auth/me", {
        headers, data:{password,confirmation:"DELETE"}, timeout:20000
      });
    }
    if (response.status() !== 200) {
      console.error("SYNTHETIC BROWSER ACCOUNT CLEANUP REQUIRED, marker:", marker);
      throw new Error("Synthetic account cleanup returned HTTP " + response.status());
    }
    removed=true;
    console.log("PASS production browser synthetic account cleanup");
  }

  let originalError = null;
  try {
    registeredOrAttempted = true;
    const signup = await api.post(ORIGIN + "/api/auth/register", {
      headers, timeout:20000,
      data:{name:"Synthetic Browser Release Tester",email,password}
    });
    expect(signup.status(),"production synthetic signup").toBe(201);

    await page.goto(ORIGIN + "/frontend/home.html", {waitUntil:"domcontentloaded"});
    await expect(page).toHaveURL(/\/frontend\/home\.html/);
    await expect(page.locator("#resumeInput")).toBeAttached();
    await page.waitForFunction(() => Boolean(window.pdfjsLib && window.calculateFullATSScoreAsync), null, {timeout:20000});

    await page.locator("#resumeInput").setInputFiles({
      name:"synthetic-release.pdf",mimeType:"application/pdf",
      buffer:makePdf([
        "Synthetic Browser Candidate",
        "Summary",
        "Software engineer building Python and SQL tools",
        "Technical Skills: Python, SQL, Git",
        "Education",
        "Bachelor of Technology",
        "Mumbai University",
        "2024",
        "Projects",
        "1. API Monitor",
        "Built Python services for a synthetic monitoring project",
        "2. Reporting Tool",
        "Created SQL-based reports for synthetic data"
      ])
    });
    await page.locator("#analyzeBtn").click();
    await expect(page.locator("#goResumeAnalysisReport.visible")).toBeVisible({timeout:45000});

    const parsed = await page.evaluate(() => window.resumeData || {});
    expect(parsed.skills).toEqual(expect.arrayContaining(["Python","SQL"]));
    expect(parsed.education?.map(item=>item.degree)).toEqual(["Bachelor of Technology"]);
    expect(parsed.projects?.map(item=>item.title)).toEqual(["API Monitor","Reporting Tool"]);
    console.log("PASS actual production PDF upload and parser");

    await page.locator("#jobDescriptionInput").fill(
      "Required Skills:\n- Python\nPreferred Skills:\n- SQL"
    );
    await page.locator("#jobMatchBtn").click();
    await expect.poll(async () => page.evaluate(() => {
      const r=window.latestJobMatchResult;
      return r ? {required:r.requiredSkills,preferred:r.preferredSkills} : null;
    }),{timeout:15000}).toEqual({required:["python"],preferred:["sql"]});
    await expect(page.locator("#jobMatchV2 .jv-evidence-score")).toContainText("Evidence Match:");
    console.log("PASS actual production Job Match");

    // Capture a real A4 print rendition and verify its text layer in memory.
    // This uses the built-in Chromium print renderer, not a mocked PDF.
    await page.evaluate(() => { window.print = () => {}; });
    await page.locator(".go-resume-print-btn").click();
    await expect(page.locator("#goResumePrintRoot")).toContainText("Target Job Match");
    await page.emulateMedia({ media:"print" });
    const pdfBytes = await page.pdf({ format:"A4", printBackground:true });
    expect(pdfBytes.subarray(0,5).toString()).toBe("%PDF-");
    expect(pdfBytes.length).toBeGreaterThan(2000);
    const printed = await page.evaluate(async base64 => {
      const documentBytes = Uint8Array.from(atob(base64), character => character.charCodeAt(0));
      const pdf = await window.pdfjsLib.getDocument({data:documentBytes}).promise;
      const lines = [];
      for (let index=1; index<=pdf.numPages; index++) {
        const content = await (await pdf.getPage(index)).getTextContent();
        lines.push(content.items.map(item=>item.str).join(" "));
      }
      const count=pdf.numPages;
      await pdf.destroy();
      return { count, text:lines.join(" ") };
    }, pdfBytes.toString("base64"));
    expect(printed.count).toBeGreaterThanOrEqual(1);
    expect(printed.count).toBeLessThanOrEqual(8);
    expect(printed.text).toContain("Analysis Report");
    expect(printed.text).toContain("Target Job Match");
    expect(printed.text).toContain("Intelligence Match");
    await page.emulateMedia({media:"screen"});
    console.log("PASS actual production A4 PDF export content and layout bounds");

    // Verify LinkedIn OAuth initiates using a signed state and a valid
    // callback without consenting to a third-party account connection.
    // Do not follow the 302 to LinkedIn or exchange any authorization codes.
    const linkedinStart = await api.get(ORIGIN+"/api/linkedin/login", {
      headers, maxRedirects:0, timeout:20000
    });
    expect(linkedinStart.status(),"LinkedIn start should redirect to OAuth").toBe(302);
    const location = new URL(linkedinStart.headers()["location"]);
    expect(location.origin).toBe("https://www.linkedin.com");
    expect(location.pathname).toBe("/oauth/v2/authorization");
    expect(location.searchParams.get("response_type")).toBe("code");
    expect(location.searchParams.get("scope")).toBe("openid profile email");
    expect(location.searchParams.get("state")?.length).toBeGreaterThan(40);
    const callback = new URL(location.searchParams.get("redirect_uri"));
    expect(callback.protocol).toBe("https:");
    expect(callback.pathname).toBe("/api/linkedin/callback");
    // Our authenticated session cookie is host-only. Returning on a
    // different Vercel alias would lose the session and break OAuth.
    expect(callback.origin, "LinkedIn callback must use the signed-in app origin").toBe(ORIGIN);
    console.log("PASS LinkedIn OAuth start configuration (no external consent)");

    // Give the asynchronous history bridge time to persist the generated
    // synthetic analysis before changing pages.
    await expect.poll(async () => {
      const response=await api.get(ORIGIN+"/api/analysis/history", {headers,timeout:12000});
      if(response.status()!==200)return -1;
      const data=await response.json();
      return Array.isArray(data.analyses)?data.analyses.length:-1;
    },{timeout:25000}).toBeGreaterThan(0);

    await page.goto(ORIGIN+"/frontend/history.html", {waitUntil:"domcontentloaded"});
    await expect(page.locator(".history-card").first()).toBeVisible({timeout:20000});
    await expect(page.locator("#historyCount")).toContainText("saved analysis");
    await page.locator(".history-open-btn").first().click();
    await expect(page.locator(".history-card.expanded")).toBeVisible();
    await page.locator("[data-delete]").first().click();
    await expect(page.locator(".history-card")).toHaveCount(0,{timeout:15000});
    console.log("PASS actual production saved history and individual deletion");

    await page.locator("#deleteAccountBtn").click();
    await expect(page.locator("#accountDeletionModal")).toBeVisible();
    await page.locator("#accountDeletionPassword").fill(password);
    await page.locator("#accountDeletionPhrase").fill("DELETE");
    await page.locator("#confirmDeleteAccountBtn").click();
    await expect(page).toHaveURL(/\/frontend\/register\.html/,{timeout:25000});
    removed=true;
    const me=await api.get(ORIGIN+"/api/auth/me",{headers,timeout:12000});
    expect(me.status(),"deleted browser account must be invalid").toBe(401);
    console.log("PASS actual production account deletion UI and session revocation");
    expect(pageErrors,"first-party page JavaScript errors").toEqual([]);
  } catch (error) { originalError = error; }
  finally {
    try { await cleanup(); }
    catch (cleanupError) { originalError = cleanupError; }
  }
  if (originalError) throw originalError;
});
