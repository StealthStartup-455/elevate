import { expect, test } from "@playwright/test";
import { randomStudentId } from "../src/features/climbers/student-id";

// Desk staff remove a climber from their page under Customers (#288), after an
// "are you sure". Needs the demo logins (DEMO_MODE).
test("desk staff remove a climber after confirming", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("desk");
  await page.getByLabel("Password").fill("desk");
  await page.getByRole("button", { name: /log in|sign in/i }).click();
  await expect(page).toHaveURL(/\/desk/);

  const unique = Date.now().toString().slice(-6);
  const last = `Remove${unique}`;
  await page.goto("/desk/customers/new");
  // The page briefly renders the form twice while it loads; wait for one.
  await expect(page.locator('input[name="dateOfBirth"]')).toHaveCount(1);
  await page.getByRole("textbox", { name: "First name" }).fill("Robin");
  await page.getByRole("textbox", { name: "Last name" }).fill(last);
  await page.getByRole("textbox", { name: "Phone number" }).fill(`250557${unique.slice(-4)}`);
  await page.getByLabel("Student ID").fill(randomStudentId());
  await page.getByLabel("Date of birth").fill("1994-02-02");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/desk\/customers\/[0-9a-f-]+\?added=1/);
  const profile = new URL(page.url()).pathname;

  const open = page.getByRole("button", { name: "Remove climber" });
  await open.click();
  const confirm = page.getByRole("dialog", { name: "Are you sure?" });
  await confirm.getByRole("button", { name: "Keep climber" }).click();
  await expect(confirm).toBeHidden();

  await open.click();
  await confirm.getByRole("button", { name: "Remove climber" }).click();
  await expect(page).toHaveURL(/\/desk\/customers$/);
  // By role: Next keeps the page just left in the DOM, hidden.
  await expect(page.getByRole("table", { name: "Customers" })).toBeVisible();
  await expect(page.getByRole("link", { name: `Robin ${last}` })).toHaveCount(0);
  await page.goto(profile);
  await expect(page.getByRole("heading", { name: `Robin ${last}` })).toHaveCount(0);
});
