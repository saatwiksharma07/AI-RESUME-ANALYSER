const { defineConfig, devices } = require("@playwright/test");

// Separate from the local synthetic browser suite: this config runs only
// when the dedicated production acceptance workflow is explicitly triggered.
module.exports = defineConfig({
  testDir: "./tests/production-browser",
  testMatch: "**/*.spec.cjs",
  timeout: 180000,
  expect: { timeout: 15000 },
  retries: 0, // never create duplicate synthetic production accounts
  workers: 1,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "https://ai-resume-analyser-two-drab.vercel.app",
    trace: "off", screenshot: "off", video: "off"
  },
  projects: [{ name:"chromium", use:{...devices["Desktop Chrome"]} }]
});
