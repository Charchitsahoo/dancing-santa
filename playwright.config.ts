import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const allBrowsers = process.env.E2E_ALL_BROWSERS === "1";

/**
 * End-to-end tests run against a production build (what Vercel serves), not the dev server.
 * `npm run e2e` builds, starts it on its own port and runs everything.
 * Set E2E_BASE_URL to test an already-deployed site instead (no local server is started).
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`,
    acceptDownloads: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] }, testIgnore: /video\.spec\.ts/ },
    // Opt-in: needs `npx playwright install firefox webkit`. Video encoding depends on WebCodecs,
    // so these projects run the pages and the upload flow, and the video test accepts a graceful
    // "this browser can't make videos" message.
    ...(allBrowsers
      ? [
          { name: "firefox", use: { ...devices["Desktop Firefox"] } },
          { name: "safari", use: { ...devices["Desktop Safari"] } },
        ]
      : []),
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npm run build && npx next start -p ${PORT}`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 300_000,
      },
});
