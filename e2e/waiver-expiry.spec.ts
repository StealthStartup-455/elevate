import { expect, test, type Page } from "@playwright/test";

// A waiver running out within a week (#198): the climber is nudged to renew it on
// their phone, and staff see when it runs out, with signing at the desk as the
// fallback. Needs the demo login and the seed: one of today's members signed a
// year ago less a few days, so the table says "Waiver expires …".

async function logIn(page: Page, username: string, landsOn: RegExp) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(username);
  await page.getByLabel("Password").fill(username);
  await page.getByRole("button", { name: /log in|sign in/i }).click();
  await expect(page).toHaveURL(landsOn);
}

test("staff and the climber both see a waiver running out this week, and the climber can renew it early", async ({
  page,
  browser,
}) => {
  await logIn(page, "desk", /\/desk/);
  const table = page.getByRole("main").getByRole("table", { name: /check-ins? (today|on )/ });
  const row = table.getByRole("row").filter({ hasText: /Waiver expires/ }).first();
  // Other tests check people in, which can push the seeded visit off the first page.
  for (let n = 1; n <= 10; n++) {
    if (n > 1) await page.goto(`/desk?page=${n}`);
    await table.waitFor();
    if (await row.isVisible()) break;
  }
  const when = ((await row.textContent()) ?? "").match(/Waiver expires (\w+(?: \d+)?)/)?.[1];
  expect(when).toBeTruthy();

  // The climber panel says when, asks staff to have them renew it, and offers the desk fallback.
  await row.getByRole("link").first().click();
  const panel = page.getByRole("complementary");
  await expect(panel.getByRole("alert").filter({ hasText: `Waiver expires ${when}` })).toContainText(
    "renew it on their phone",
  );
  await expect(panel.getByRole("link", { name: "Sign here" })).toBeVisible();

  // Their customer page says it too, and the fallback opens the form even though it's still valid.
  const climberId = new URL(page.url()).searchParams.get("climber");
  await page.goto(`/desk/customers/${climberId}`);
  const main = page.getByRole("main");
  await expect(main.getByText(`Expires ${when}`, { exact: true })).toBeVisible();
  const username = ((await main.getByText(/^Username /).textContent()) ?? "").replace(/^Username\s*/, "").trim();
  await main.getByRole("link", { name: "Sign here" }).click();
  await expect(page).toHaveURL(new RegExp(`/desk/customers/${climberId}/waiver$`));
  await expect(page.getByText(`Your waiver runs out ${when}`)).toBeVisible();

  // The climber's Home nudges them, and the button takes them to the form.
  const context = await browser.newContext();
  const phone = await context.newPage();
  await logIn(phone, username, /\/me/);
  const ready = phone.getByTestId("ready-to-climb");
  await expect(ready).toContainText(`Waiver runs out ${when}`);
  await ready.getByRole("link", { name: "Renew the waiver" }).click();
  await expect(phone).toHaveURL(/\/me\/waiver/);
  await expect(phone.getByText(`Your waiver runs out ${when}`)).toBeVisible();
  await context.close();
});
