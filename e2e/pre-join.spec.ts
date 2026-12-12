import { expect, test } from "@playwright/test";
import { signUpDemoCustomer } from "./climber";

// Before a climber joins a gym, Home, Membership and Check in used to act as
// if they already belonged to the demo gym. All three now point to Explore
// instead (#301).
test("before joining a gym, Home, Membership and Check in point to Explore", async ({ page }) => {
  const unique = Date.now().toString().slice(-6);
  await signUpDemoCustomer(page, {
    firstName: "Pre",
    lastName: `Join${unique}`,
    phone: `250558${unique.slice(-4)}`,
    dateOfBirth: "1995-03-03",
    join: false,
  });
  await expect(page).toHaveURL(/\/me\/explore$/);
  // Scoped to <main>: while a page streams in, a second copy can sit outside it.
  const main = page.getByRole("main");

  await page.goto("/me");
  await expect(main.getByText("Join a gym to see its events, busyness and hours.")).toBeVisible();
  await expect(main.getByRole("link", { name: "Explore gyms" })).toBeVisible();
  await expect(main.getByText(/before you climb/i)).not.toBeVisible();

  await page.goto("/me/membership");
  await expect(main.getByText("Join a gym to see your membership, and buy a pass.")).toBeVisible();

  await page.goto("/me/check-in");
  await expect(main.getByText("Join a gym to get your check-in code.")).toBeVisible();
  await expect(main.getByText("No membership")).not.toBeVisible();

  // Joining afterwards restores the real content.
  await page.goto("/me/explore");
  await page.getByRole("button", { name: "Elevate Demo Gym" }).click();
  await expect(page).toHaveURL(/\/me\/register$/, { timeout: 15_000 });
  await page.goto("/me");
  await expect(main.getByText(/^Hi, Pre$/)).toBeVisible();
});
