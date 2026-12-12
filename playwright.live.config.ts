import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "tests/live",
  timeout: 90000,
  expect: { timeout: 20000 },
  workers: 1,
  use: { ...devices["iPhone 13"], defaultBrowserType: "chromium", baseURL: "https://uc-campanion.vercel.app" },
});
