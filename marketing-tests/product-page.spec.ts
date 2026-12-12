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
      await expect(page).toHaveURL(/#about$/);
      await expect(page.locator("#about").getByRole("heading", { level: 2 })).toBeInViewport();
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
      await expect(page.locator("#sales-walkthrough").getByRole("heading", { level: 2 })).toBeInViewport();
      await expect(page.locator(".phone-frame img")).toHaveCount(3);
      for (const [plan, price] of [
        ["Core", "$199"],
        ["Plus", "$349"],
        ["Pro", "$529"],
      ] as const) {
        const card = page.getByRole("article", { name: plan, exact: true });
        await expect(card.locator(".plan-price")).toContainText(price);
        await expect(card.locator(".plan-price")).toContainText("per month / location");
        await expect(card.getByRole("link")).toHaveAttribute("href", /^mailto:/);
      }
      const core = page.getByRole("article", { name: "Core", exact: true });
      await expect(core.getByRole("listitem").filter({ hasText: /barcode check-in/i })).toBeVisible();
      await expect(page.locator("#pricing")).not.toContainText(/(?:data|member) migration/i);
      await expect(page.locator(".pilot-banner")).toContainText(/free for 90 days/i);
      await page.evaluate(async () => {
        for (const image of document.images) image.loading = "eager";
        await Promise.all([...document.images].map((image) => image.decode()));
      });
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      const demoLinks = page.getByRole("link", { name: "Try the live demo" });
      await expect(demoLinks).toHaveCount(4);
      for (const link of await demoLinks.all()) {
        await expect(link).toHaveAttribute("href", "https://elevate-staging-psi.vercel.app/login");
      }
      const email = page.locator('.hero a[href^="mailto:"]');
      await expect(email).toHaveAttribute("href", /^mailto:elevate\.climbing\.team@gmail\.com\?subject=/);
      const feedback = page.getByRole("group", { name: /paraphrased.*feedback/i });
      await expect(feedback.getByRole("article")).toHaveCount(2);
      await expect(feedback.locator("blockquote, q")).toHaveCount(0);
      await expect(page.locator("body")).not.toContainText(/CARSA|Stelly|Fusion/i);
      const faq = page.locator("#faq details");
      const barcode = faq.filter({ has: page.locator("summary").filter({ hasText: /student ID/i }) });
      await barcode.locator("summary").focus();
      await page.keyboard.press("Enter");
      await expect(barcode).toHaveAttribute("open", "");
      await expect(barcode.locator("p")).toContainText(/barcode only.*student ID/i);
      await expect(barcode.locator("p")).toContainText(/name or phone/i);
      const pricing = faq.filter({ has: page.locator('a[href="#pricing"]') });
      await pricing.locator("summary").click();
      await expect(pricing.locator("p")).toContainText(/data import.*not available/i);
      const timing = faq.filter({ has: page.locator("summary").filter({ hasText: /fast.*check-in/i }) });
      await timing.locator("summary").click();
      await expect(timing.locator("p")).toContainText(/2:03.*4:16.*three attempts/i);
      await expect(timing.locator("p")).toContainText(/4 seconds in both/i);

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
        neutralBackgrounds: [...document.querySelectorAll(".feedback-grid .card, #features, .feature-icon, .pilot-banner")]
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
        brokenIcons: [...document.querySelectorAll<SVGUseElement>(".feature-icon use")]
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
      if (width === 375 || width === 1600) {
        await page.screenshot({ path: test.info().outputPath(`product-${colorScheme}-${width}.png`), fullPage: true });
      }
    });
  }
}
