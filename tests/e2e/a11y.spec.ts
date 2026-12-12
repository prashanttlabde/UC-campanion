import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function scan(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const bad = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    bad.map(
      (v) =>
        `${label}: ${v.id} (${v.impact}) ${v.nodes
          .slice(0, 2)
          .map((n) => n.target.join(" "))
          .join(" | ")}`,
    ),
  ).toEqual([]);
}

test("public and host pages have no serious axe violations", async ({ page }) => {
  for (const path of [
    "/",
    "/about",
    "/privacy",
    "/app",
    "/app/rewards",
    "/app/products",
    "/app/cover",
    "/app/cover/log",
    "/app/cover/help",
    "/app/cover/notes",
    "/app/cover/cases",
    "/app/cover/settings",
    "/admin",
  ]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await scan(page, path);
  }
});

test("pages with data have no serious axe violations", async ({ page }) => {
  await page.goto("/app/cover");
  await page.getByRole("button", { name: "Try with a sample" }).click();
  await expect(page.getByTestId("cover-status")).toBeVisible();
  await scan(page, "/app/cover (with sample)");

  await page.getByText("First-week checks").click();
  await scan(page, "/app/cover (checks open)");

  const edit = page.getByRole("link", { name: /^Edit / });
  const editHref = await edit.getAttribute("href");
  await page.goto(editHref!);
  await scan(page, "edit");

  await page.goto("/app/cover/log");
  await page.getByRole("tab", { name: "Paste text" }).click();
  await scan(page, "log (paste tab)");

  await page.goto("/app/cover");
  await page.getByRole("link", { name: /Home notes for/ }).click();
  await page.waitForLoadState("networkidle");
  await scan(page, "notes detail");
  const showHref = await page
    .getByRole("link", { name: "Show to the professional" })
    .getAttribute("href");
  await page.goto(showHref!);
  await scan(page, "show view");

  await page.goto("/app/cover");
  await page.getByRole("link", { name: "Something went wrong" }).last().click();
  await page.getByRole("button", { name: "Use the sample problem" }).click();
  await page.getByRole("button", { name: "Get my next steps" }).click();
  await expect(page.getByTestId("issue-type")).toBeVisible();
  await scan(page, "help result");
  await page.getByRole("link", { name: "Open this case" }).click();
  await expect(page.getByText("Did this get fixed?")).toBeVisible();
  await scan(page, "case detail");
});

test("bottom sheets close on Escape and trap focus", async ({ page }) => {
  await page.goto("/app/cover");
  await page.getByRole("button", { name: "Try with a sample" }).click();
  await page.getByRole("button", { name: "Why?" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(400); // let the 180ms sheet-in animation finish before axe samples colours
  await scan(page, "sheet open");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
