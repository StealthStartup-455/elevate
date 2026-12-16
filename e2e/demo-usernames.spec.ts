import { expect, test, type Page } from "@playwright/test";
import { randomStudentId } from "../src/features/climbers/student-id";

// Demo logins (#128): each climber gets a stored, plain-ASCII username when
// they are created, so same-name climbers can each log in, an accented name
// logs in without typing accents, and a name edit keeps the login. The
// climber's email works too. Needs the demo logins (DEMO_MODE).

async function logIn(page: Page, who: string, password = who) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Email").fill(who);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: /log in|sign in/i }).click();
}

async function addClimber(
  page: Page,
  { firstName, lastName, phone, dateOfBirth, email = "" }: { firstName: string; lastName: string; phone: string; dateOfBirth: string; email?: string },
) {
  await logIn(page, "desk");
  await expect(page).toHaveURL(/\/desk/);
  await page.goto("/desk/customers/new");
  // The page briefly renders the form twice while it loads; wait for one.
  await expect(page.locator('input[name="dateOfBirth"]')).toHaveCount(1);
  await page.getByRole("textbox", { name: "First name" }).fill(firstName);
  await page.getByRole("textbox", { name: "Last name" }).fill(lastName);
  await page.getByRole("textbox", { name: "Phone number" }).fill(phone);
  if (email) await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByLabel("Student ID").fill(randomStudentId());
  await page.getByLabel("Date of birth").fill(dateOfBirth);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/desk\/customers\/[0-9a-f-]+\?added=1/);
  return new URL(page.url()).pathname.split("/").pop()!;
}

const main = (page: Page) => page.getByRole("main");

test("two climbers with the same name can each log in", async ({ page }) => {
  const unique = Date.now().toString().slice(-6);
  const last = `Haverford${unique}`;
  await addClimber(page, { firstName: "Riley", lastName: last, phone: `250559${unique.slice(-4)}`, dateOfBirth: "1990-01-01" });
  await addClimber(page, { firstName: "Riley", lastName: last, phone: `250558${unique.slice(-4)}`, dateOfBirth: "1991-02-02" });

  await logIn(page, `riley.${last.toLowerCase()}`);
  await expect(page).toHaveURL(/\/me$/);
  await expect(main(page).getByText(`Your demo login: riley.${last.toLowerCase()}`, { exact: true })).toBeVisible();

  await logIn(page, `riley.${last.toLowerCase()}2`);
  await expect(page).toHaveURL(/\/me$/);
  await expect(main(page).getByText(`Your demo login: riley.${last.toLowerCase()}2`, { exact: true })).toBeVisible();
});

test("an accented name logs in without typing the accents", async ({ page }) => {
  const unique = Date.now().toString().slice(-6);
  await addClimber(page, { firstName: "Zoë", lastName: `Lefèvre${unique}`, phone: `250557${unique.slice(-4)}`, dateOfBirth: "1992-03-03" });
  await logIn(page, `zoe.lefevre${unique}`);
  await expect(page).toHaveURL(/\/me$/);
  await expect(main(page).getByRole("heading", { name: "Hi, Zoë" })).toBeVisible();
});

test("editing a name at the desk keeps the login", async ({ page }) => {
  const unique = Date.now().toString().slice(-6);
  const last = `Brown${unique}`;
  const id = await addClimber(page, { firstName: "Jamie", lastName: last, phone: `250556${unique.slice(-4)}`, dateOfBirth: "1993-04-04" });

  await page.goto(`/desk/customers/${id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("textbox", { name: "Last name" }).fill(`Green${unique}`);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: `Jamie Green${unique}` })).toBeVisible();
  // The desk page still shows the original login.
  await expect(main(page).getByText(`jamie.brown${unique}`, { exact: true })).toBeVisible();

  await logIn(page, `jamie.brown${unique}`);
  await expect(page).toHaveURL(/\/me$/);
  await expect(main(page).getByRole("heading", { name: "Hi, Jamie" })).toBeVisible();

  // The new name is not a login.
  await logIn(page, `jamie.green${unique}`);
  await expect(page.getByText("Unknown email or password.")).toBeVisible();
});

test("the climber's email works as the demo login", async ({ page }) => {
  const unique = Date.now().toString().slice(-6);
  const email = `mail.${unique}@example.test`;
  await addClimber(page, { firstName: "Mel", lastName: `Mailer${unique}`, phone: `250561${unique.slice(-4)}`, dateOfBirth: "1994-05-05", email });
  await logIn(page, email);
  await expect(page).toHaveURL(/\/me$/);
  await expect(main(page).getByRole("heading", { name: "Hi, Mel" })).toBeVisible();
});
