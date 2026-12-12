import { existsSync } from "node:fs";
import { config } from "dotenv";
import { defineConfig, devices } from "@playwright/test";

// e2e must never use production data: prefer the Neon test branch.
const testEnv: Record<string, string> = {};
if (existsSync(".env.test.local")) {
  config({ path: ".env.test.local", processEnv: testEnv, quiet: true });
}

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3100",
    ...devices["iPhone 13"],
    defaultBrowserType: "chromium",
  },
  webServer: {
    command: "pnpm build && pnpm start -p 3100",
    url: "http://localhost:3100/api/health",
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env: { ...testEnv, LLM_MODE: "mock", MOCK_LLM: "1" } as Record<string, string>,
  },
});
