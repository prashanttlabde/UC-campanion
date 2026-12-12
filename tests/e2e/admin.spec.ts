import { existsSync } from "node:fs";
import { config } from "dotenv";
import { expect, test } from "@playwright/test";

config({ path: ".env.local", quiet: true });
const TOKEN = process.env.ADMIN_TOKEN;

test("admin is closed without the token and open with it, showing no free text", async ({
  page,
}) => {
  test.skip(!TOKEN || !existsSync(".env.local"), "ADMIN_TOKEN not available");
  await page.goto("/admin");
  await expect(page.getByLabel("Admin token")).toBeVisible();
  await expect(page.getByText("Admin metrics")).toHaveCount(0);

  await page.getByLabel("Admin token").fill("not-the-token");
  await page.getByRole("button", { name: "Open" }).click();
  await expect(page.getByText("That token didn't work.")).toBeVisible();

  await page.getByLabel("Admin token").fill(TOKEN!);
  await page.getByRole("button", { name: "Open" }).click();
  await expect(page.getByRole("heading", { name: "Admin metrics" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Free-tier usage (today)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Latest eval run" })).toBeVisible();
  await page.reload(); // stays signed in via the cookie
  await expect(page.getByRole("heading", { name: "Admin metrics" })).toBeVisible();
});

test("confidence card: answer once, then it is gone", async ({ page }) => {
  await page.goto("/app/cover");
  const card = page.getByRole("region", { name: /Two quick questions before you start/ });
  await expect(card).toBeVisible();
  await card.getByText("Not sure").click();
  await card.getByText("4", { exact: true }).click();
  await card.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toContainText("Thanks. That helps.");
  await page.reload();
  await expect(
    page.getByRole("region", { name: /Two quick questions before you start/ }),
  ).toHaveCount(0);
});

test("confidence card can be skipped", async ({ page }) => {
  await page.goto("/app/cover");
  await page.getByRole("button", { name: "Skip these questions" }).click();
  await expect(page.getByRole("region", { name: /Two quick questions/ })).toHaveCount(0);
});
