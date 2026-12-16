import { expect, test, type Page } from "@playwright/test";
import { randomStudentId } from "../src/features/climbers/student-id";
import { signUpDemoCustomer } from "./climber";

// Joining a gym when the desk already added this person (#234): a generic
// warning that names nobody, and "Join anyway" goes ahead. Needs the demo logins.

async function deskAddsClimber(page: Page, { firstName, lastName, phone, dateOfBirth }: Record<string, string>) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("desk");
  await page.getByLabel("Password").fill("desk");
  await page.getByRole("button", { name: /log in|sign in/i }).click();
  await expect(page).toHaveURL(/\/desk/);
  await page.goto("/desk/customers/new");
  // The page briefly renders the form twice while it loads; wait for one.
  await expect(page.locator('input[name="dateOfBirth"]')).toHaveCount(1);
  await page.getByRole("textbox", { name: "First name" }).fill(firstName);
  await page.getByRole("textbox", { name: "Last name" }).fill(lastName);
  await page.getByRole("textbox", { name: "Phone number" }).fill(phone);
  await page.getByLabel("Student ID").fill(randomStudentId());
  await page.getByLabel("Date of birth").fill(dateOfBirth);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/desk\/customers\/[0-9a-f-]+\?added=1/);
}

test("joining a gym that already has this person warns generically, and Join anyway goes ahead", async ({ page }) => {
  const unique = Date.now().toString().slice(-6);
  const person = { firstName: "Dana", lastName: `Twin${unique}`, phone: `250563${unique.slice(-4)}`, dateOfBirth: "1991-07-07" };
  await deskAddsClimber(page, person);

  await page.context().clearCookies();
  await signUpDemoCustomer(page, { ...person, join: false });
  await page.getByRole("main").getByRole("button", { name: "Join Elevate Demo Gym", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Join Elevate Demo Gym?", exact: true });
  await dialog.getByRole("button", { name: "Join gym", exact: true }).click();

  // The warning says nothing about the other record.
  await expect(dialog.getByText("You may already be registered here; ask the front desk.", { exact: false })).toBeVisible();
  await expect(dialog).not.toContainText(person.lastName);
  await expect(dialog).not.toContainText(person.phone);
  await expect(page).toHaveURL(/\/me\/explore$/);

  await dialog.getByRole("button", { name: "Join anyway", exact: true }).click();
  await expect(page).toHaveURL(/\/me\/register$/, { timeout: 15_000 });
});

test("Cancel on the warning leaves them not joined", async ({ page }) => {
  const unique = Date.now().toString().slice(-6);
  const person = { firstName: "Ari", lastName: `Twin${unique}`, phone: `250564${unique.slice(-4)}`, dateOfBirth: "1992-08-08" };
  await deskAddsClimber(page, person);

  await page.context().clearCookies();
  await signUpDemoCustomer(page, { ...person, join: false });
  await page.getByRole("main").getByRole("button", { name: "Join Elevate Demo Gym", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Join Elevate Demo Gym?", exact: true });
  await dialog.getByRole("button", { name: "Join gym", exact: true }).click();
  await expect(dialog.getByText(/You may already be registered here/)).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/me\/explore$/);
  await expect(page.getByRole("main").getByRole("button", { name: "Join Elevate Demo Gym", exact: true })).toBeVisible();
});
