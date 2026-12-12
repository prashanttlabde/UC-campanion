import { existsSync } from "node:fs";
import { config } from "dotenv";

/**
 * Integration tests must never touch production data. They use .env.test.local
 * (the Neon `test` branch). With no test file and not in CI, DB URLs are removed
 * so the integration suites skip.
 */
config({ path: ".env.local", quiet: true });
if (existsSync(".env.test.local")) {
  config({ path: ".env.test.local", override: true, quiet: true });
} else if (!process.env.CI) {
  delete process.env.DATABASE_URL;
  delete process.env.DATABASE_URL_UNPOOLED;
}
process.env.RECOVERY_PEPPER ??= "test-pepper";
