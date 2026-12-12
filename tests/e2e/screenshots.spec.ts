import { expect, test } from "@playwright/test";

// Run on demand: SHOTS=1 pnpm test:e2e tests/e2e/screenshots.spec.ts
test.skip(!process.env.SHOTS, "screenshots are generated on demand");
const dir = "docs/screenshots";

test("capture screens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app/cover");
  await page.getByRole("button", { name: "Try with a sample" }).click();
  await expect(page.getByTestId("cover-status")).toBeVisible();
  await page.screenshot({ path: `${dir}/cover-sample.png` });

  await page.goto("/app/cover/log");
  await page.getByRole("tab", { name: "Paste text" }).click();
  await page.screenshot({ path: `${dir}/log-paste.png` });

  await page.goto("/app/cover");
  await page.getByRole("link", { name: /Home notes for/ }).click();
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: `${dir}/notes-detail.png` });
  const showHref = await page.getByRole("link", { name: "Show to the professional" }).getAttribute("href");
  await page.goto(showHref!);
  await page.screenshot({ path: `${dir}/show-view.png` });

  await page.route("**/api/agent", async (route) => {
    await new Promise((r) => setTimeout(r, 2500));
    await route.continue();
  });
  await page.goto("/app/cover");
  await page.getByRole("link", { name: "Something went wrong" }).last().click();
  await page.getByRole("button", { name: "Use the sample problem" }).click();
  await page.getByRole("button", { name: "Get my next steps" }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${dir}/help-loading.png` });
  await expect(page.getByTestId("issue-type")).toBeVisible({ timeout: 20000 });
  await page.screenshot({ path: `${dir}/help-result.png`, fullPage: true });
  await page.getByRole("link", { name: "Open this case" }).click();
  await expect(page.getByText("Did this get fixed?")).toBeVisible();
  await page.screenshot({ path: `${dir}/case.png`, fullPage: true });

  await page.goto("/app/cover/settings");
  await page.screenshot({ path: `${dir}/settings.png`, fullPage: true });
});
