import { expect, test, type Page } from "@playwright/test";

// The desk POS (elevate-docs#56): find a climber, fill the cart, check out
// with GST and PST, tender, then void. Needs the demo login (DEMO_MODE) and seeded
// products (`npm run db:seed`).

async function openPos(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("desk");
  await page.getByLabel("Password").fill("desk");
  await page.getByRole("button", { name: /log in|sign in/i }).click();
  await expect(page).toHaveURL(/\/desk/);
  await page.getByRole("link", { name: "POS", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Point of sale" })).toBeVisible();
}

async function pickClimber(page: Page, name: string) {
  await page.getByRole("searchbox", { name: "Search climbers" }).fill(name);
  await page.getByRole("list", { name: "Matching climbers" }).getByText(name).click();
}

test("staff sell a day pass and rentals, tender cash, then void the sale", async ({ page }) => {
  await openPos(page);
  await pickClimber(page, "Nevin Gill");

  await page.getByRole("button", { name: /^Day pass/ }).click();
  await page.getByRole("button", { name: /^Shoe rental/ }).click();
  // The tile and the cart both have a plus; use the one on the tile.
  await page.getByRole("region", { name: "Rentals and chalk" }).getByLabel("One more Shoe rental").click();
  // 25.00 + 2 × 6.00, before tax.
  await expect(page.getByLabel("Subtotal")).toHaveText("$37.00");

  await page.getByRole("button", { name: "Checkout" }).click();
  const checkout = page.getByRole("dialog", { name: "Checkout" });
  // GST 5% on 37.00 is 1.85; PST 7% on the 12.00 of rentals is 0.84.
  await expect(checkout).toContainText("GST (5%)");
  await expect(checkout).toContainText("$1.85");
  await expect(checkout).toContainText("PST (7%)");
  await expect(checkout).toContainText("$0.84");
  await expect(checkout).toContainText("$39.69");
  await checkout.getByRole("button", { name: "Cash" }).click();
  // No pennies: $39.69 in cash rounds to $39.70 (#250).
  await expect(checkout).toContainText("Take $39.70 in cash");
  await expect(checkout.getByRole("button", { name: "Tender" })).toBeDisabled();
  await checkout.getByLabel("Cash received").fill("30");
  await expect(checkout).toContainText("Still owed: $9.70");
  await checkout.getByRole("button", { name: "Clear" }).click();
  // Each bill adds to the cash received.
  await checkout.getByRole("button", { name: "+$20", exact: true }).click();
  await checkout.getByRole("button", { name: "+$5", exact: true }).click();
  await expect(checkout).toContainText("Still owed: $14.70");
  await checkout.getByRole("button", { name: "Clear" }).click();
  await checkout.getByRole("button", { name: "+$50", exact: true }).click();
  await expect(checkout).toContainText("$10.30");
  await checkout.getByRole("button", { name: "Tender" }).click();

  const done = page.getByRole("dialog", { name: "Sale saved" });
  await expect(done).toContainText("$39.70 paid by cash for Nevin Gill");
  await expect(done).toContainText("Give back $10.30 in change");
  await expect(done).toContainText("Day pass: today");
  // They can be checked in from here (#289).
  await done.getByRole("button", { name: "Check in", exact: true }).click();
  // Either way the dialog says what happened: seeded climbers may already be in.
  await expect(done).toContainText(/is checked in\.|Not checked in\./);
  await done.getByRole("button", { name: "Back to POS" }).click();

  const sales = page.getByRole("table", { name: "Today's sales" });
  const row = sales.getByRole("row").filter({ hasText: "Nevin Gill" }).first();
  // The row shows what went in the till: $39.70, not $39.69 (#250).
  await expect(row).toContainText("$39.70");
  await row.getByRole("button", { name: /^Void/ }).click();
  const voiding = page.getByRole("dialog", { name: "Void sale" });
  await voiding.getByLabel("Reason").fill("Test sale");
  await voiding.getByRole("button", { name: "Void sale" }).click();
  await expect(voiding).toBeHidden();
  await expect(sales.getByRole("row").filter({ hasText: "Test sale" }).first()).toContainText("Voided");

  // End of day: totals by payment type, and the till counted against cash sales.
  await page.getByRole("button", { name: "Cash out" }).click();
  const cashOut = page.getByRole("dialog", { name: "Cash out" });
  const byTender = cashOut.getByRole("table", { name: "Cash out by payment type" });
  for (const tender of ["Card", "Cash", "Online", "Total"]) {
    await expect(byTender.getByRole("row").filter({ hasText: tender }).first()).toBeVisible();
  }
  await expect(cashOut).toContainText(/voided sales? \(/);
  await cashOut.getByLabel("Cash counted in the till").fill("abc");
  await expect(cashOut).toContainText("Enter an amount");
  await cashOut.getByRole("button", { name: "Done" }).click();
  await expect(cashOut).toBeHidden();
});

test("a missing waiver is a warning, not a block", async ({ page }) => {
  await openPos(page);
  await pickClimber(page, "Seth Miller");
  await page.getByRole("button", { name: /^Day pass/ }).click();
  await expect(page.getByText("No waiver on file")).toBeVisible();
  await expect(page.getByRole("button", { name: "Checkout" })).toBeEnabled();
});

test("POS from a climber's panel opens them again after picking someone else (#255, #240)", async ({ page }) => {
  await openPos(page);
  // Opened from the Check-in panel, staff pick another climber in the POS, then
  // open the first climber from the panel again. Next.js keeps the POS page
  // alive in between, so this used to show the wrong climber.
  const openFromPanel = async () => {
    await page.getByRole("link", { name: "Check-in", exact: true }).click();
    await page.getByRole("combobox", { name: "Find climber" }).fill("Nevin Gill");
    await page.getByRole("option", { name: /Nevin Gill/ }).click();
    await page.getByRole("complementary").getByRole("link", { name: "POS" }).click();
    await expect(page).toHaveURL(/\/desk\/pos\?climber=/);
    await expect(page.getByRole("group", { name: "Selected climber" })).toContainText("Nevin Gill");
  };
  await openFromPanel();
  await pickClimber(page, "Seth Miller");
  await expect(page.getByRole("group", { name: "Selected climber" })).toContainText("Seth Miller");
  // The Check-in page keeps its own search too: clear it first.
  await page.getByRole("link", { name: "Check-in", exact: true }).click();
  await page.getByRole("combobox", { name: "Find climber" }).clear();
  await openFromPanel();
});

test("the climber search is always there, and picking someone replaces the climber (#240)", async ({ page }) => {
  await openPos(page);
  await pickClimber(page, "Seth Miller");
  const search = page.getByRole("searchbox", { name: "Search climbers" });
  await expect(search).toBeVisible();
  await expect(page.getByRole("button", { name: "Change climber" })).toHaveCount(0);
  // Searching again drops a list down and blurs the sale area, not the nav, and keeps the climber.
  await search.click();
  await expect(page.getByRole("heading", { name: "Checked in today" })).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCSS("filter", "none");
  await expect(page.getByRole("heading", { name: "Add to cart" }).locator("xpath=ancestor::div[contains(@class,'grid')][1]")).toHaveCSS("filter", /blur/);
  await search.press("Escape");
  await expect(page.getByRole("heading", { name: "Checked in today" })).toBeHidden();
  await expect(page.getByRole("group", { name: "Selected climber" })).toContainText("Seth Miller");
  await pickClimber(page, "Nevin Gill");
  await expect(page.getByRole("group", { name: "Selected climber" })).toContainText("Nevin Gill");
});

test("switching climber with items in the cart asks first (#239)", async ({ page }) => {
  await openPos(page);
  await pickClimber(page, "Nevin Gill");
  await page.getByRole("button", { name: /^Chalk/ }).click();
  await expect(page.getByText("Chalk").first()).toBeVisible();

  // Keep cart: still Nevin, still the chalk.
  await pickClimber(page, "Seth Miller");
  const ask = page.getByRole("dialog", { name: "Switch climber?" });
  await expect(ask).toContainText("empties Nevin Gill's cart");
  await ask.getByRole("button", { name: "Keep cart" }).click();
  await expect(page.getByRole("group", { name: "Selected climber" })).toContainText("Nevin Gill");

  // Switch: Seth, with an empty cart.
  await pickClimber(page, "Seth Miller");
  await page.getByRole("dialog", { name: "Switch climber?" }).getByRole("button", { name: "Switch climber" }).click();
  await expect(page.getByRole("group", { name: "Selected climber" })).toContainText("Seth Miller");
  await expect(page.getByRole("button", { name: "Checkout" })).toBeDisabled();
});
