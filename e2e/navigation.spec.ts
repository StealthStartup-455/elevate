import { expect, test, type Page } from "@playwright/test";

// Empty pages stay out of the menus until they have content, so a gym owner
// in a demo never clicks into a blank page (#65). The routes still work.
// Needs the demo login (DEMO_MODE), like smoke.spec.ts.

async function logIn(page: Page, username: string, landsOn: RegExp) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(username);
  await page.getByLabel("Password").fill(username);
  await page.getByRole("button", { name: /log in|sign in/i }).click();
  await expect(page).toHaveURL(landsOn);
}

const menus = [
  { user: "desk", home: /\/desk/, shown: ["Check-in", "Customers", "Calendar", "Waivers"], hidden: [] as string[] },
  { user: "demo-valid-active", home: /\/me/, shown: ["Home", "Check in", "Membership", "Classes"], hidden: ["/me/stats"] },
];

for (const { user, home, shown, hidden } of menus) {
  test(`${user}'s menu leaves out empty pages, which still load`, async ({ page }) => {
    await logIn(page, user, home);
    const nav = page.getByRole("navigation");
    for (const name of shown) await expect(nav.getByRole("link", { name, exact: true })).toBeVisible();
    for (const path of hidden) {
      await expect(nav.locator(`a[href="${path}"]`)).toHaveCount(0);
      const response = await page.goto(path);
      expect(response?.ok()).toBe(true);
    }
  });
}

test("the desk marks the page you're on, and old Climbers links open Customers", async ({ page }) => {
  await logIn(page, "desk", /\/desk/);
  const nav = page.getByRole("navigation");
  await expect(nav.getByRole("link", { name: "Check-in", exact: true })).toHaveAttribute("aria-current", "page");

  await nav.getByRole("link", { name: "Customers", exact: true }).click();
  await expect(page).toHaveURL(/\/desk\/customers$/);
  await expect(nav.getByRole("link", { name: "Customers", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Check-in", exact: true })).not.toHaveAttribute("aria-current", "page");

  // The pages used to live under /desk/climbers.
  await page.goto("/desk/climbers/new?from=bookmark");
  await expect(page).toHaveURL(/\/desk\/customers\/new\?from=bookmark$/);
  await page.goto("/desk/climbers");
  await expect(page).toHaveURL(/\/desk\/customers$/);
  await expect(page.getByRole("heading", { name: "Customers", level: 1 })).toBeVisible();
});

test("account settings uses the bottom gear tab, with no header button and logout only inside settings", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await logIn(page, "demo-valid-active", /\/me$/);
  const nav = page.getByRole("navigation", { name: "Main" });
  const settings = nav.getByRole("link", { name: "Account settings", exact: true });
  await expect(settings.locator("svg")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Account settings", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Log out", exact: true })).toHaveCount(0);
  await settings.click();
  await expect(page).toHaveURL(/\/me\/settings$/);
  await expect(page.getByRole("link", { name: "Back to membership" })).toHaveCount(0);
  await expect(settings).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Home", exact: true })).not.toHaveAttribute("aria-current", "page");

  for (const width of [320, 375, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      for (const tab of await nav.getByRole("link").all()) {
        const target = await tab.boundingBox();
        const label = await tab.locator("span").boundingBox();
        if (!target || !label) throw new Error("A bottom tab is not visible.");
        expect(target.width).toBeGreaterThanOrEqual(44);
        expect(target.height).toBeGreaterThanOrEqual(44);
        expect(label.x).toBeGreaterThanOrEqual(target.x);
        expect(label.x + label.width).toBeLessThanOrEqual(target.x + target.width + 1);
        const labelLayout = await tab.locator("span").evaluate((element) => {
          const style = getComputedStyle(element);
          return { height: element.getBoundingClientRect().height, lineHeight: Number.parseFloat(style.lineHeight) };
        });
        expect(labelLayout.height).toBeLessThanOrEqual(labelLayout.lineHeight + 1);
        expect(await tab.locator("span").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
      }
      const path = test.info().outputPath(`account-settings-${width}-${colorScheme}.png`);
      await page.screenshot({ path, fullPage: true });
      await test.info().attach(`account-settings-${width}-${colorScheme}`, { path, contentType: "image/png" });
    }
  }
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  await expect(page).not.toHaveURL(/\/me/);
});
