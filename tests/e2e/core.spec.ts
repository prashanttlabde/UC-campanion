import { expect, test } from "@playwright/test";

test("sample flow shows a cover card with 20 days left", async ({ page }) => {
  await page.goto("/app/cover");
  await expect(page.getByRole("heading", { name: "Nothing logged yet" })).toBeVisible();
  await page.getByRole("button", { name: "Try with a sample" }).click();
  const status = page.getByTestId("cover-status");
  await expect(status).toHaveAttribute("data-status", "inside");
  await expect(status).toContainText("20");
  await expect(status).toContainText("days of cover left");
  await expect(page.getByText("SAMPLE", { exact: true })).toBeVisible();
  await expect(page.getByText("Last done by Ramesh")).toBeVisible();
  await expect(page.getByText(/First-week checks \(4\)/)).toBeVisible();
});

test("tab bar navigation, aria-current and NEW pill", async ({ page }) => {
  await page.goto("/app");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByText("NEW")).toBeVisible();
  await nav.getByRole("link", { name: /Rewards/ }).click();
  await expect(nav.getByRole("link", { name: /Rewards/ })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: /My Cover/ }).click();
  await expect(page).toHaveURL(/\/app\/cover$/);
  await expect(nav.getByRole("link", { name: /My Cover/ })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: /Home/ }).click();
  await expect(nav.getByText("NEW")).toHaveCount(0);
});

test("host tile shows the concept toast", async ({ page }) => {
  await page.goto("/app");
  await page.getByRole("button", { name: "Salon" }).click();
  await expect(page.getByRole("status")).toContainText("Go to My Cover, it is part of the solution.");
});

test("old paths redirect permanently", async ({ request }) => {
  const r = await request.get("/app/help", { maxRedirects: 0 });
  expect(r.status()).toBe(308);
  expect(r.headers()["location"]).toContain("/app/cover/help");
});

test("log via form, notes, show view, delete all data", async ({ page }) => {
  await page.goto("/app/cover/log");
  await page.getByText("Plumbing", { exact: true }).click();
  await page.getByLabel("Appliance or area").fill("Kitchen sink");
  await page.getByLabel("What was done").fill("Replaced tap washer. Call 9876543210");
  await page.getByLabel("Professional's first name (optional)").fill("Suresh");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/app\/cover\?new=/);
  const card = page.getByRole("article", { name: "Kitchen sink" });
  await expect(card).toContainText("Replaced tap washer");
  await expect(card).not.toContainText("9876543210"); // masked before storing
  await expect(card).toContainText("[number hidden]");

  // validation: future date blocked
  await page.goto("/app/cover/log");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();

  // notes + show view (no tab bar)
  await page.goto("/app/cover");
  await card.getByRole("link", { name: /Home notes/ }).click();
  await page.getByLabel("Add a note").fill("Stop valve under the sink");
  await page.getByRole("button", { name: "Add a note" }).click();
  await expect(page.getByText("Stop valve under the sink")).toBeVisible();
  await page.getByRole("link", { name: "Show to the professional" }).click();
  await expect(page.getByRole("heading", { name: "Kitchen sink" })).toBeVisible();
  await expect(page.getByText("Stop valve under the sink")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await page.getByRole("link", { name: "Close" }).click();

  // recovery code + delete all
  await page.goto("/app/cover/settings");
  await page.getByRole("button", { name: "Show my recovery code" }).click();
  await expect(page.getByTestId("recovery-code")).toHaveText(/^\w+ \w+ \w+ \w+$/);
  await page.getByRole("button", { name: "Delete all my data" }).click();
  await page.getByLabel("Type DELETE").fill("DELETE");
  await page.getByRole("button", { name: "Delete all", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/cover$/);
  await expect(page.getByRole("heading", { name: "Nothing logged yet" })).toBeVisible();
});
