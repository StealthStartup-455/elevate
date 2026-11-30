import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openTab, signUpDemoCustomer } from "./climber";

// The Calendar view on the Classes tab (#101): a day with a class shows it underneath, tapping
// it opens a sheet that signs up and cancels like the Classes list, and the choice of view
// stays in the URL. Needs the demo login (DEMO_MODE) and the seeded calendar.

test("a climber finds a class on the calendar and signs up from its sheet", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true });
  const page = await context.newPage();

  // A new climber, so no class is booked yet and the seed's bookings stay as they are.
  const unique = Date.now().toString().slice(-6);
  await signUpDemoCustomer(page, {
    firstName: "Casey",
    lastName: `Cal${unique}`,
    phone: `250559${unique.slice(-4)}`,
    dateOfBirth: "1992-07-07",
  });
  await expect(page.getByRole("link", { name: "Sign waiver" })).toBeVisible();

  // The registration screen links to the dashboard, whose tab bar holds Classes.
  await page.goto("/me");
  await openTab(page, "Classes");
  await page.getByRole("button", { name: "Calendar" }).click();
  await expect(page).toHaveURL(/view=calendar/);
  // Scoped to <main>: while the page streams in, a second copy can sit outside it.
  const main = page.getByRole("main");
  const calendar = main.getByTestId("calendar");
  await expect(calendar.getByRole("button", { pressed: true })).toHaveAttribute("aria-current", "date");

  // The seed puts classes over the next two weeks: pick the first day with one. Near the
  // end of a month they are all in the next month, so go there when this one has none.
  let dayWithClass = calendar.getByRole("button", { name: /\d+ class/ }).first();
  if ((await dayWithClass.count()) === 0) {
    await main.getByRole("button", { name: "Next month" }).click();
    dayWithClass = calendar.getByRole("button", { name: /\d+ class/ }).first();
  }
  const label = (await dayWithClass.getAttribute("aria-label"))!;
  await dayWithClass.click();
  await expect(dayWithClass).toHaveAttribute("aria-pressed", "true");
  const day = main.getByTestId("calendar-day");
  await expect(day.getByRole("heading", { level: 2 })).toHaveText(label.split(":")[0]);
  // The seed opens every day it has a class: its hours show under the date.
  await expect(day.getByTestId("calendar-hours")).toHaveText(/^(Open|Special hours) \d/);

  await day.getByRole("list").getByRole("button").last().click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  expect((await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations).toEqual([]);

  await sheet.getByRole("button", { name: "Sign up" }).click();
  await expect(sheet.getByText("You're in")).toBeVisible();
  await sheet.getByRole("button", { name: /Cancel sign-up/ }).click();
  await expect(sheet.getByRole("button", { name: "Sign up" })).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();

  // It goes a year ahead: eleven more months, then the arrow stops. From the current month,
  // which the class above may have moved us off.
  const previous = calendar.getByRole("button", { name: "Previous month" });
  while (await previous.isEnabled()) await previous.click();
  const next = calendar.getByRole("button", { name: "Next month" });
  for (let i = 0; i < 11; i++) await next.click();
  await expect(next).toBeDisabled();
  await expect(previous).toBeEnabled();

  // A reload keeps the calendar open.
  await page.reload();
  await expect(main.getByTestId("calendar")).toBeVisible();
  await context.close();
});
