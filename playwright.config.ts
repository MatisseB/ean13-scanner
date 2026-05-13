import { defineConfig, devices } from "@playwright/test";

// Multi-engine + mobile-emulation matrix. Mobile profiles run the same Playwright
// engine as their desktop sibling but with iPhone/Pixel viewport, UA, and touch
// emulation — close enough for compatibility smoke; not a substitute for real
// device farms when chasing platform-specific camera quirks.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : "50%",
  reporter: process.env.CI ? [["html", { open: "never" }], ["line"]] : "list",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    video: "retain-on-failure",
  },
  webServer: {
    command: "bun run dev",
    url: "http://localhost:5173",
    timeout: 60_000,
    reuseExistingServer: !process.env.CI,
    stdout: "ignore",
    stderr: "pipe",
  },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox-desktop", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit-desktop", use: { ...devices["Desktop Safari"] } },
    { name: "chromium-android", use: { ...devices["Pixel 7"] } },
    { name: "webkit-ios", use: { ...devices["iPhone 15"] } },
  ],
});
