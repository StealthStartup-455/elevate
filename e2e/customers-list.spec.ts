import { expect, test, type Page } from "@playwright/test";

// The desk's Customers list shows 25 a page and sorts by name or waiver (#303).

async function logInAsDesk(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("desk");
  await page.getByLabel("Password").fill("desk");
  await page.getByRole("button", { name: /log in|sign in/i }).click();
  await expect(page).toHaveURL(/\/desk/);
}

test("customers page through 25 at a time and keep the page in the URL", async ({ page }) => {
  await logInAsDesk(page);
  await page.goto("/desk/customers");

  const table = page.getByRole("table", { name: "Customers" });
  const rows = table.locator("tbody tr");
  await expect(rows).toHaveCount(25);
  await expect(page.getByText(/^1–25 of \d+$/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Previous page" })).toBeDisabled();

  const firstOnPage1 = await rows.first().textContent();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page).toHaveURL(/[?&]page=2/);
  await expect(page.getByText(/^26–\d+ of \d+$/)).toBeVisible();
  await expect(rows.first()).not.toHaveText(firstOnPage1 ?? "");

  // Reloading keeps the page.
  await page.reload();
  await expect(page.getByText(/^26–\d+ of \d+$/)).toBeVisible();
});

test("sorting by waiver puts missing waivers first", async ({ page }) => {
  await logInAsDesk(page);
  await page.goto("/desk/customers");

  await page.getByRole("combobox", { name: "Sort by" }).click();
  await page.getByRole("option", { name: "Waiver, needs attention first" }).click();
  await expect(page).toHaveURL(/[?&]sort=waiver/);

  const firstWaiver = page.getByRole("table", { name: "Customers" }).locator("tbody tr").first().locator("td").nth(3);
  await expect(firstWaiver).toHaveText("missing");
});
