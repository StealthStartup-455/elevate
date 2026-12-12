import { expect, test, type Browser, type Page } from "@playwright/test";
import { pressScan, scanResult, signUpDemoCustomer } from "./climber";
import { signWaiverForm } from "./sign-waiver";

// A scan the desk can't check in (#221): the climber gets a red row at the top
// of the Check-in list with the reason, it isn't counted as a check-in, and it
// follows staff resolving it.

async function newPage(browser: Browser, phone = false): Promise<Page> {
  const context = await browser.newContext(
    phone ? { viewport: { width: 390, height: 844 }, isMobile: true } : {},
  );
  return context.newPage();
}

/** "58 check-ins today" -> 58 */
async function todayCount(desk: Page): Promise<number> {
  const title = desk.getByText(/^\d+ check-ins? today$/);
  await expect(title).toBeVisible();
  return Number.parseInt((await title.textContent()) ?? "", 10);
}

test("a blocked scan gets a red row with its reason until staff resolve it, without counting as a visit", async ({
  browser,
}) => {
  const desk = await newPage(browser);
  await desk.goto("/login");
  await desk.getByLabel("Email").fill("desk");
  await desk.getByLabel("Password").fill("desk");
  await desk.getByRole("button", { name: /log in|sign in/i }).click();
  await expect(desk).toHaveURL(/\/desk/);
  await desk.goto("/desk");
  const before = await todayCount(desk);

  // A new climber with no waiver and no pass scans in.
  const phone = await newPage(browser, true);
  const unique = Date.now().toString().slice(-6);
  await signUpDemoCustomer(phone, {
    firstName: "Rory",
    lastName: `Blocked${unique}`,
    phone: `250557${unique.slice(-4)}`,
    dateOfBirth: "1993-03-03",
  });
  await phone.goto("/me");
  await pressScan(phone);
  await expect(scanResult(phone)).toContainText("Can't check you in yet", { timeout: 10_000 });

  // The desk's list shows them in a red row, with the reason in words, without a reload.
  const name = `Rory Blocked${unique}`;
  const table = desk.getByRole("table", { name: /check-ins? today/ });
  const blocked = table.locator('tr[data-arrival="blocked"]').filter({ hasText: name });
  await expect(blocked).toBeVisible({ timeout: 20_000 });
  await expect(blocked).toContainText("Can't check in");
  await expect(blocked).toContainText("No waiver signed");
  await expect(blocked).toContainText("No membership, day pass or punch card");
  // Not a check-in: the count doesn't change.
  expect(await todayCount(desk)).toBe(before);

  // Resolve opens their panel; signing the waiver leaves only the pass.
  await blocked.getByRole("button", { name: `Resolve ${name}` }).click();
  const panel = desk.locator('[aria-labelledby="climber-panel-title"]');
  await expect(panel).toBeVisible();
  // Still red while their panel is open (selected).
  await expect(blocked).toBeVisible();
  await panel.getByRole("link", { name: "Sign waiver" }).click();
  await expect(desk).toHaveURL(/\/desk\/customers\/[0-9a-f-]+\/waiver$/);
  await signWaiverForm(desk);
  await expect(desk.getByText("Waiver signed", { exact: true })).toBeVisible();
  await desk.goto("/desk");
  await expect(blocked).toBeVisible();
  await expect(blocked).not.toContainText("No waiver signed");
  await expect(blocked).toContainText("No membership, day pass or punch card");

  // A free day pass and a check-in: the arrival row goes, a real visit takes its place.
  await desk.getByRole("button", { name: "Check in", exact: true }).click();
  const dialog = desk.getByRole("dialog");
  await dialog.getByLabel("Search name, phone or V number").fill(name);
  await dialog.getByRole("list", { name: "Matching climbers" }).getByText(name).click();
  await dialog.getByRole("button", { name: "Give free day pass" }).click();
  await dialog.getByRole("button", { name: "Manually check in" }).click();
  await expect(dialog).toContainText("is checked in");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(table.locator("tr[data-arrival]").filter({ hasText: name })).toHaveCount(0, { timeout: 20_000 });
  await expect(table.getByRole("row").filter({ hasText: name })).toHaveCount(1);
  expect(await todayCount(desk)).toBe(before + 1);
});
