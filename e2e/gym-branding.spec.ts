import AxeBuilder from "@axe-core/playwright";
import { expect as baseExpect, test } from "@playwright/test";
import sharp from "sharp";

test.use({ actionTimeout: 15_000 });
const expect = baseExpect.configure({ timeout: 15_000 });

test("owner branding persists across desk pages, replacements and removal", async ({ page }) => {
  test.setTimeout(180_000);
  const gymName = `Branding Gym ${Date.now()}`;
  await page.goto("/gym/signup");
  await page.getByLabel("Gym name").fill(gymName);
  await page.getByLabel("Your name").fill("Gym Owner");
  await page.getByLabel("Email").fill(`branding-${Date.now()}@example.test`);
  await page.getByLabel("Password").fill("owner-password");
  await page.getByRole("button", { name: "Create gym", exact: true }).click();
  await expect(page).toHaveURL(/\/desk$/, { timeout: 30_000 });
  const nav = page.getByRole("navigation");
  const main = page.getByRole("main");
  await expect(nav.getByText(gymName, { exact: true })).toBeVisible();
  await nav.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(main.getByRole("heading", { name: "Gym settings" })).toBeVisible();
  await expect(main.getByText("No logo uploaded.", { exact: false })).toBeVisible();

  let previousLogo: string | null = null;
  for (const [index, background] of ["navy", "teal"].entries()) {
    const buffer = await sharp({ create: { width: 100, height: 50, channels: 3, background } }).png().toBuffer();
    await main.getByLabel("Gym logo", { exact: true }).setInputFiles({ name: "logo.png", mimeType: "image/png", buffer });
    await main.getByRole("button", { name: index ? "Replace logo" : "Upload logo", exact: true }).click();
    await expect(main.getByRole("alert")).toHaveText("Gym logo saved.");
    const image = nav.getByRole("img", { name: `${gymName} logo`, exact: true });
    await expect(image).toBeVisible();
    await expect(image).toHaveJSProperty("naturalWidth", 100);
    const savedLogo = await image.getAttribute("src");
    expect(savedLogo).not.toBe(previousLogo);
    previousLogo = savedLogo;
    await page.reload();
    await expect(image).toBeVisible();
  }

  for (const path of ["/desk/customers", "/desk/events/calendar", "/desk/waivers", "/desk/settings"]) {
    await page.goto(path);
    await expect(nav.getByText(gymName, { exact: true })).toBeVisible();
    await expect(nav.getByRole("img", { name: `${gymName} logo`, exact: true })).toBeVisible();
  }
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations).toEqual([]);
      const path = test.info().outputPath(`gym-settings-${colorScheme}-${width}.png`);
      await page.screenshot({ path, fullPage: true });
      await test.info().attach(`gym-settings-${colorScheme}-${width}`, { path, contentType: "image/png" });
    }
  }
  await main.getByLabel("Gym logo", { exact: true }).setInputFiles({
    name: "broken.png", mimeType: "image/png", buffer: Buffer.from("not an image"),
  });
  await main.getByRole("button", { name: "Replace logo", exact: true }).click();
  await expect(main.getByRole("alert")).toContainText("That image couldn't be read.");
  await expect(nav.getByRole("img", { name: `${gymName} logo`, exact: true })).toBeVisible();
  await main.getByRole("button", { name: "Remove logo", exact: true }).click();
  await expect(main.getByRole("alert")).toHaveText("Gym logo removed.");
  await expect(nav.getByRole("img", { name: `${gymName} logo`, exact: true })).toHaveCount(0);
  await page.reload();
  await expect(nav.getByText(gymName, { exact: true })).toBeVisible();
  await expect(nav.getByRole("img", { name: `${gymName} logo`, exact: true })).toHaveCount(0);
});

test("desk staff see their gym, not another gym's logo, and cannot edit settings", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("desk");
  await page.getByLabel("Password").fill("desk");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/desk$/);
  await expect(page.getByRole("navigation").getByText("Elevate Demo Gym", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Settings", exact: true })).toHaveCount(0);
  await page.goto("/desk/settings");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText("Only managers and owners can change gym settings.");
  await expect(page.getByRole("main").getByLabel("Gym logo", { exact: true })).toHaveCount(0);
});
