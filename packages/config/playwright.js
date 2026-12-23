import { devices } from "@playwright/test";

const url = "http://localhost:4173";

/** Chromium only, one worker: parallel browsers have run the dev machine out of memory. */
export const toolE2e = {
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: url, locale: "en-US", trace: "on-first-retry" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm build:page && pnpm preview",
    url,
    reuseExistingServer: !process.env.CI,
  },
};
