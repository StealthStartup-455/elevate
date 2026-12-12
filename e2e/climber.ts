import { expect, type Page } from "@playwright/test";
import { randomStudentId } from "../src/features/climbers/student-id";

// Helpers for the climber app's tabs (#101). The QR code and "Simulate scan" are on the Check
// in tab, so a scan opens it first, through the tab bar like a climber would.

export async function openTab(page: Page, name: "Home" | "Check in" | "Membership" | "Classes" | "Account settings") {
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name, exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
}

// What the Check in tab says about the latest scan (#224): waiting for staff,
// what's in the way, or checked in. Not a dialog: the code stays on screen.
export function scanResult(phone: Page) {
  return phone.getByRole("status", { name: "Check-in result" });
}

export async function pressScan(phone: Page) {
  if (!new URL(phone.url()).pathname.startsWith("/me/check-in")) await openTab(phone, "Check in");
  await phone.getByRole("button", { name: "Simulate scan" }).click();
}

export async function joinGymFromExplore(page: Page, name: string) {
  await page.getByRole("main").getByRole("button", { name: `Join ${name}`, exact: true }).click();
  await page.getByRole("dialog", { name: `Join ${name}?`, exact: true })
    .getByRole("button", { name: "Join gym", exact: true }).click();
  await expect(page).toHaveURL(/\/me\/register$/, { timeout: 15_000 });
}

export async function signUpDemoCustomer(
  page: Page,
  {
    firstName,
    lastName,
    phone,
    dateOfBirth,
    // Join the demo gym right after signing up, as a real customer would.
    // Set false to leave them on Explore, not yet joined to any gym (#301).
    join = true,
  }: { firstName: string; lastName: string; phone: string; dateOfBirth: string; join?: boolean },
) {
  await page.goto("/signup");
  const main = page.getByRole("main");
  await main.getByRole("textbox", { name: "First name", exact: true }).fill(firstName);
  await main.getByRole("textbox", { name: "Last name", exact: true }).fill(lastName);
  await main.getByRole("textbox", { name: "Student ID (optional)", exact: true }).fill(randomStudentId());
  await main.getByRole("textbox", { name: "Phone number", exact: true }).fill(phone);
  await main.getByRole("textbox", { name: "Email", exact: true }).fill(`${firstName}.${lastName}@elevate.test`);
  await main.getByLabel("Date of birth").fill(dateOfBirth);
  await main.getByLabel("Password").fill("test-password");
  await main.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/me\/explore$/);
  if (!join) return;
  await joinGymFromExplore(page, "Elevate Demo Gym");
}
