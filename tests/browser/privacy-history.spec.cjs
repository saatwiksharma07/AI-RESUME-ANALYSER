const { test, expect } = require("@playwright/test");

// All endpoints are intercepted. These tests cannot read or delete production
// accounts, analysis history or real resumes.
function fakeHistory() {
  const now = "2026-11-11T10:00:00.000Z";
  return [
    { id:"10000000-0000-4000-8000-000000000001", file_name:"synthetic-backend.pdf",
      resume_score:84, career_profile_score:77, job_match_score:70, created_at:now,
      report_json:{
        resumeSections:{skills:22,education:14},resumeSectionMax:{skills:25,education:20},
        careerSections:{skills:18},careerSectionMax:{skills:25},
        careerStatus:"Analyzed",strengths:["Synthetic technical evidence"],
        priorities:["Add measurable outcomes"],
        jobMatch:{jobTitle:"Synthetic Engineer",intelligenceMatchScore:70,
          evidenceMatchScore:65,matchedSkills:["Python"],missingSkills:["Docker"]}
      }
    },
    { id:"10000000-0000-4000-8000-000000000002", file_name:"synthetic-projects.pdf",
      resume_score:81, career_profile_score:74, job_match_score:null, created_at:now,
      report_json:{feedback:["Synthetic recommendations only"]}
    }
  ];
}

async function mockHistoryApis(page, state) {
  await page.route("**/api/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const { pathname, searchParams } = url;
    const method = request.method();
    const json = (status, body) => route.fulfill({
      status, contentType:"application/json", body:JSON.stringify(body)
    });
    if (pathname === "/api/app-url")
      return json(200,{origin:"http://127.0.0.1:4173"});
    if (pathname === "/api/auth/me") {
      if (method === "GET")
        return state.session ? json(200,{authenticated:true,user:{
          id:"synthetic-test-user",name:"Release Test",email:"test@example.invalid"
        }}) : json(401,{authenticated:false});
      if (method === "DELETE") {
        const body = JSON.parse(request.postData() || "{}");
        state.deletionAttempts.push({
          password:body.password,confirmation:body.confirmation
        });
        if (!state.session) return json(401,{authenticated:false});
        if (body.confirmation !== "DELETE") return json(400,{error:"Confirmation required"});
        if (body.password !== "synthetic-secret-password")
          return json(403,{error:"Incorrect current password."});
        state.session = false;
        state.records = [];
        return json(200,{deleted:true});
      }
    }
    if (pathname === "/api/analysis/history") {
      if (!state.session) return json(401,{error:"Sign in required"});
      if (method === "GET") return json(200,{analyses:state.records});
      if (method === "DELETE") {
        const id = searchParams.get("id");
        state.deletions.push(id || "all");
        state.records = id ? state.records.filter(item=>item.id!==id) : [];
        return json(200,{deleted:true,all:!id});
      }
    }
    if (pathname === "/api/linkedin/me") return json(200,{connected:false});
    if (pathname === "/api/auth/features") return json(200,{enabled:false});
    return json(404,{error:"Synthetic endpoint not mocked"});
  });
}

test("saved history controls, password confirmation and account deletion work end-to-end in browser", async ({ page }) => {
  const state = { session:true, records:fakeHistory(), deletions:[], deletionAttempts:[] };
  await mockHistoryApis(page,state);
  await page.goto("/frontend/history.html");
  await expect(page.locator("#historyCount")).toContainText("2 saved analyses");
  await expect(page.locator(".history-card")).toHaveCount(2);
  await page.locator('[data-expand="10000000-0000-4000-8000-000000000001"]').click();
  await expect(page.locator("#history-10000000-0000-4000-8000-000000000001")).toContainText("Synthetic Engineer");
  await expect(page.locator("#history-10000000-0000-4000-8000-000000000001")).toContainText("Docker");
  await page.locator('[data-delete="10000000-0000-4000-8000-000000000001"]').click();
  await expect(page.locator("#historyCount")).toContainText("1 saved analysis");
  await expect(page.locator(".history-card")).toHaveCount(1);
  expect(state.deletions).toEqual(["10000000-0000-4000-8000-000000000001"]);

  await page.locator("#clearHistoryBtn").click();
  await expect(page.locator("#historyModal")).toBeVisible();
  await expect(page.locator("#historyCancelBtn")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("#historyConfirmBtn")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#historyCancelBtn")).toBeFocused();
  await page.locator("#historyCancelBtn").click();
  await expect(page.locator("#clearHistoryBtn")).toBeFocused();
  await expect(page.locator("#historyModal")).toBeHidden();
  expect(state.records.length).toBe(1);
  await page.locator("#clearHistoryBtn").click();
  await page.locator("#historyConfirmBtn").click();
  await expect(page.locator("#historyCount")).toHaveText("No saved analyses");
  await expect(page.locator(".history-card")).toHaveCount(0);
  expect(state.deletions).toEqual(["10000000-0000-4000-8000-000000000001","all"]);
  await expect(page.locator("#historyConfirmBtn")).toBeEnabled();

  await page.locator("#deleteAccountBtn").click();
  await expect(page.getByRole("dialog",{name:"Permanently delete your account?"})).toBeVisible();
  await expect(page.locator("#accountDeletionPassword")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("#confirmDeleteAccountBtn")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#accountDeletionPassword")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#accountDeletionModal")).toBeHidden();
  await expect(page.locator("#deleteAccountBtn")).toBeFocused();

  await page.locator("#deleteAccountBtn").click();
  await page.locator("#accountDeletionPassword").fill("synthetic-secret-password");
  await page.locator("#accountDeletionPhrase").fill("delete");
  await page.locator("#confirmDeleteAccountBtn").click();
  expect(state.deletionAttempts).toHaveLength(0);
  await expect(page.locator("#historyToast")).toContainText("type DELETE exactly");

  await page.locator("#accountDeletionPhrase").fill("DELETE");
  await page.locator("#accountDeletionPassword").fill("wrong-password");
  await page.locator("#confirmDeleteAccountBtn").click();
  await expect(page.locator("#historyToast")).toContainText("Incorrect current password.");
  await expect(page.locator("#accountDeletionModal")).toBeVisible();
  expect(state.session).toBe(true);
  expect(state.deletionAttempts).toHaveLength(1);

  await page.locator("#accountDeletionPassword").fill("synthetic-secret-password");
  await page.locator("#confirmDeleteAccountBtn").click();
  await expect(page).toHaveURL(/frontend\/register\.html/);
  expect(state.session).toBe(false);
  expect(state.deletionAttempts).toHaveLength(2);
  expect(state.deletionAttempts[1].confirmation).toBe("DELETE");
  expect(state.records).toHaveLength(0);
});

test("privacy controls remain readable on narrow mobile screens", async ({ page }) => {
  const state = { session:true, records:fakeHistory(), deletions:[], deletionAttempts:[] };
  await mockHistoryApis(page,state);
  await page.setViewportSize({width:375,height:812});
  await page.goto("/frontend/history.html");
  await expect(page.locator("#deleteAccountBtn")).toBeVisible();
  await expect(page.locator("#clearHistoryBtn")).toBeVisible();
  await page.locator("#deleteAccountBtn").click();
  await expect(page.getByRole("dialog",{name:"Permanently delete your account?"})).toBeVisible();
  await expect(page.locator("#accountDeletionPassword")).toBeVisible();
  const fitsViewport = await page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth + 1
  );
  expect(fitsViewport).toBe(true);
  await page.goto("/frontend/privacy.html");
  await expect(page.getByRole("heading",{name:"Privacy & data controls"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Delete your data"})).toBeVisible();
  expect(await page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth + 1
  )).toBe(true);
});
