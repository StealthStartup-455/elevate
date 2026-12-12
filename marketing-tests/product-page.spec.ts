import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { climberColors as colors, climberText } from "../src/components/ui/theme/climber/tokens";

for (const colorScheme of ["light", "dark"] as const) {
  for (const width of [375, 768, 1280, 1600]) {
    test(`${colorScheme} at ${width}px: owner flow, honest proof and contact`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      const holds = page.locator(".page-holds");
      await expect(holds).toHaveAttribute("aria-hidden", "true");
      if (width >= 1280) {
        await expect(holds).toBeVisible();
      } else {
        await expect(holds).toBeHidden();
      }
      for (const id of [1, 2, 6, 9]) {
        await expect(holds.locator(`img[src="assets/holds/hold-${id}.png"]`).first()).toHaveAttribute("alt", "");
      }
      if (width < 1024) {
        const menu = page.locator(".mobile-menu");
        await menu.getByText("Menu", { exact: true }).focus();
        await page.keyboard.press("Enter");
        await expect(menu).toHaveAttribute("open", "");
      }
      const navigation = page.getByRole("navigation", { name: width < 1024 ? "Mobile navigation" : "Main navigation", exact: true });
      await expect(navigation.getByRole("link", { name: "Pricing", exact: true })).toHaveAttribute("href", "#pricing");
      await expect(page.locator("header a[href='#gym-tested']")).toHaveCount(0);
      await navigation.getByRole("link", { name: "About", exact: true }).click();
      await expect(page.getByRole("heading", { name: "Climbers building for the people behind the desk." })).toBeVisible();
      await expect(page.locator("#about")).toContainText("University of Victoria (UVic)");
      await expect(page.locator("#about")).toContainText("Victoria, BC, Canada");
      await expect(page.locator("#features .walkthrough")).toHaveCount(3);
      await expect(page.locator(".eyebrow, .flow-header, .preview-tag")).toHaveCount(0);
      const featureNavigation = page.getByRole("navigation", { name: "Explore Elevate’s features", exact: true });
      for (const [name, target] of [
        ["Passes and checkout", "#sales-walkthrough"],
        ["Staff gym calendar", "#calendar-walkthrough"],
        ["Climber mobile app", "#member-walkthrough"],
        ["All features", "#feature-overview"],
      ]) {
        await expect(featureNavigation.getByRole("link", { name, exact: true })).toHaveAttribute("href", target);
      }
      await featureNavigation.getByRole("link", { name: "Passes and checkout", exact: true }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#sales-walkthrough$/);
      await expect(page.getByRole("heading", { name: "From “I need a pass” to a clear checkout.", exact: true })).toBeInViewport();
      await expect(page.locator(".phone-frame img")).toHaveCount(3);
      await expect(page.locator(".feature-card .feature-icon use")).toHaveCount(8);
      for (const [plan, price, features] of [
        ["Core", "$199", ["QR check-in", "Member search", "Registration", "Waivers"]],
        ["Plus", "$349", ["Everything in Core", "Live busyness", "Hours and events", "Classes and calendar"]],
        ["Pro", "$529", ["Everything in Plus", "POS", "Memberships", "Rentals"]],
      ] as const) {
        const card = page.getByRole("article", { name: plan, exact: true });
        await expect(card.locator(".plan-price")).toContainText(price);
        await expect(card.locator(".plan-price")).toContainText("per month / location");
        await expect(card.getByRole("listitem")).toHaveText([...features]);
      }
      await expect(page.locator(".included-plan")).toContainText("Guided onboarding and setup");
      await expect(page.locator(".included-plan")).toContainText("Data migration, done by our team");
      await expect(page.locator(".pilot-banner")).toContainText("Free for 90 days, in exchange for timed check-ins and a testimonial.");
      await expect(page.locator(".gym-photos img")).toHaveCount(2);
      await page.evaluate(async () => {
        for (const image of document.images) image.loading = "eager";
        await Promise.all([...document.images].map((image) => image.decode()));
      });
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Faster check-in.More time on the floor.");
      const demoLinks = page.getByRole("link", { name: "Try the live demo" });
      await expect(demoLinks).toHaveCount(4);
      for (const link of await demoLinks.all()) {
        await expect(link).toHaveAttribute("href", "https://elevate-staging-psi.vercel.app/login");
      }
      const email = page.locator(".hero").getByRole("link", { name: "Talk to our team" });
      await expect(email).toHaveAttribute("href", /^mailto:elevate\.climbing\.team@gmail\.com\?subject=/);
      await expect(page.locator(".proof-bar")).toHaveCount(0);
      await expect(page.getByText("Interview-informed", { exact: true })).toHaveCount(0);
      const testimonials = page.getByRole("group", { name: "Gym staff testimonials", exact: true }).locator("figure");
      await expect(testimonials).toHaveCount(2);
      await expect(testimonials.locator(".testimonial-mark[aria-hidden='true']")).toHaveCount(2);
      await expect(testimonials.first().locator("figcaption")).toContainText("CARSA Climbing Centre");
      await expect(testimonials.first().locator("figcaption")).toContainText("paraphrased trial feedback");
      await expect(testimonials.first()).toContainText("less cluttered than Fusion");
      await expect(testimonials.last()).toContainText("The Boulder Climbing Gym (Stelly’s)");
      await expect(testimonials.last().locator("blockquote")).toHaveText("“Elevate was much easier and more intuitive to use”");
      await expect(page.locator(".trial-results")).toHaveCount(0);
      await expect(page.getByText("About half the time to welcome a new member.", { exact: true })).toHaveCount(0);
      await expect(page.locator("body")).not.toContainText("Illustrative");
      await expect(page.locator("body")).not.toContainText("approval pending");
      await expect(page.locator("body")).not.toContainText("MVP");
      await expect(page.locator("body")).not.toContainText("Product flow illustration");
      await expect(page.locator("body")).not.toContainText("not been published");
      await page.getByText("Where has Elevate been tested?", { exact: true }).click();
      await expect(page.getByText("Staff at UVic’s CARSA Climbing Centre tried check-in and POS", { exact: false })).toBeVisible();
      await page.getByText("How fast is check-in?", { exact: true }).click();
      await expect(page.getByText("Returning-member scans took 4 seconds in both.", { exact: false })).toBeVisible();
      await expect(page.getByText("CARSA check-ins were not timed.", { exact: false })).toBeVisible();
      await page.getByText("Can I speak to a person?", { exact: true }).focus();
      await page.keyboard.press("Enter");
      await expect(page.getByText("Yes. Email", { exact: false })).toBeVisible();

      const checks = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        brokenImages: [...document.images].filter((image) => !image.complete || !image.naturalWidth).map((image) => image.src),
        background: getComputedStyle(document.body).backgroundColor,
        bodySize: getComputedStyle(document.body).fontSize,
        holds: (() => {
          const content = document.querySelector(".hero")!.getBoundingClientRect();
          const images = [...document.querySelectorAll<HTMLImageElement>(".hold-rail img")]
            .filter((image) => image.getBoundingClientRect().width > 0);
          return {
            visible: images.length,
            outsideContent: images.every((image) => {
              const rect = image.getBoundingClientRect();
              return rect.right <= content.left || rect.left >= content.right;
            }),
            nonInteractive: images.every((image) => getComputedStyle(image).pointerEvents === "none"),
            variedSizes: new Set(images.map((image) => getComputedStyle(image).width)).size >= 4,
            unevenSpacing: [...document.querySelectorAll(".hold-rail")].every((rail) => {
              const positions = [...rail.querySelectorAll("img")].map((image) => image.getBoundingClientRect().top);
              const gaps = positions.slice(1).map((position, index) => position - positions[index]);
              return Math.max(...gaps) > Math.min(...gaps) * 1.5;
            }),
            spreadDownPage: [...document.querySelectorAll(".hold-rail")].every((rail) => {
              const positions = [...rail.querySelectorAll("img")].map((image) => image.getBoundingClientRect().top);
              return Math.max(...positions) - Math.min(...positions) > document.body.scrollHeight * 0.7;
            }),
          };
        })(),
        neutralBackgrounds: [...document.querySelectorAll(".quote-grid .card, #features, .feature-icon, .pilot-banner")]
          .map((element) => getComputedStyle(element).backgroundColor),
        featureNavigation: (() => {
          const menu = document.querySelector(".feature-nav")!;
          const bounds = menu.getBoundingClientRect();
          const rows = new Map<number, DOMRect[]>();
          for (const link of menu.querySelectorAll("a")) {
            const rect = link.getBoundingClientRect();
            const top = Math.round(rect.top);
            rows.set(top, [...(rows.get(top) ?? []), rect]);
          }
          return {
            textAlign: getComputedStyle(menu).textAlign,
            centeredRows: [...rows.values()].every((rects) =>
              Math.abs((Math.min(...rects.map((rect) => rect.left)) + Math.max(...rects.map((rect) => rect.right))) / 2
                - (bounds.left + bounds.width / 2)) < 2),
          };
        })(),
        phoneFrame: getComputedStyle(document.querySelector(".phone-frame")!, "::after").backgroundImage,
        brokenIcons: [...document.querySelectorAll<SVGUseElement>(".feature-icon use, .testimonial-mark use")]
          .filter((icon) => !document.getElementById(icon.getAttribute("href")!.slice(1))).length,
        brokenAnchors: [...document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
          .filter((link) => link.hash && !document.getElementById(link.hash.slice(1))).map((link) => link.hash),
      }));
      expect(checks.overflow).toBe(false);
      expect(checks.brokenImages).toEqual([]);
      expect(checks.brokenAnchors).toEqual([]);
      expect(checks.brokenIcons).toBe(0);
      expect(checks.phoneFrame).toContain("iphone-x-frame.png");
      expect(checks.featureNavigation).toEqual({ textAlign: "center", centeredRows: true });
      const neutralColors = [colors[colorScheme].page, colors[colorScheme].surface, colors[colorScheme].subtle]
        .map((hex) => `rgb(${[1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)).join(", ")})`);
      for (const background of checks.neutralBackgrounds) expect(neutralColors).toContain(background);
      const hex = colors[colorScheme].page;
      const rgb = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
      expect(checks.background).toBe(`rgb(${rgb.join(", ")})`);
      expect(checks.bodySize).toBe(`${climberText.body.size}px`);
      expect(checks.holds.visible).toBe(width >= 1280 ? 35 : 0);
      expect(checks.holds.outsideContent).toBe(true);
      expect(checks.holds.nonInteractive).toBe(true);
      if (width >= 1280) {
        expect(checks.holds.spreadDownPage).toBe(true);
        expect(checks.holds.variedSizes).toBe(true);
        expect(checks.holds.unevenSpacing).toBe(true);
      }
      expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations).toEqual([]);
      await page.screenshot({ path: test.info().outputPath(`product-${colorScheme}-${width}.png`), fullPage: true });
      if ((colorScheme === "light" && width === 1280) || (colorScheme === "dark" && width === 375)) {
        for (const selector of [".hero", "#gym-tested", ".phone", ".feature-nav", ".feature-grid", "#pricing"]) {
          await page.locator(selector).first().screenshot({
            path: test.info().outputPath(`${selector.slice(1)}-${colorScheme}-${width}.png`),
          });
        }
      }
      if (width === 1600) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: test.info().outputPath(`holds-top-${colorScheme}.png`) });
        await page.locator("#calendar-walkthrough").scrollIntoViewIfNeeded();
        await page.screenshot({ path: test.info().outputPath(`holds-middle-${colorScheme}.png`) });
      }
    });
  }
}
