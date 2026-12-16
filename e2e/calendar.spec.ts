import { expect, test, type Browser, type Page } from "@playwright/test";
import { openTab } from "./climber";

// The gym calendar on the climber dashboard (#101): the event banner, opening
// hours with busyness, set changes and class sign-up, and the desk's Events
// page where staff keep it. Needs the demo login (DEMO_MODE) and the seeded
// calendar (`npm run db:seed`).

const GYM_TIME_ZONE = "America/Vancouver";

async function logIn(page: Page, username: string, landsOn: RegExp) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(username);
  await page.getByLabel("Password").fill(username);
  await page.getByRole("button", { name: /log in|sign in/i }).click();
  await expect(page).toHaveURL(landsOn);
}

async function phone(browser: Browser) {
  const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true });
  return { context, page: await context.newPage() };
}

// "2026-11-05T18:00" for a datetime-local field, on the gym's clock.
function gymLocal(date: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: GYM_TIME_ZONE,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

test("a climber sees the gym's week, events and wall resets on their phone", async ({ browser }) => {
  const { context, page } = await phone(browser);
  await logIn(page, "demo-valid-active", /\/me/);
  const main = page.getByRole("main");

  // The seeded events are coming up, so Home announces the soonest.
  await expect(main.getByTestId("event-banner")).toContainText("Climbing film night");

  // Open or closed now, then seven days of hours with the seeded closed day.
  await expect(main.getByTestId("open-status")).toContainText(/Open now|Closed now/);
  const hours = main.getByRole("list", { name: "Opening hours this week" });
  await expect(hours.getByRole("listitem")).toHaveCount(7);
  await expect(hours.getByRole("listitem").first()).toContainText("Today");
  await expect(hours).toContainText("Staff training day");

  // Busyness by hour is one tap away.
  const toggle = main.getByRole("button", { name: "Show busy times" });
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(main.getByRole("button", { name: "Hide busy times" })).toHaveAttribute("aria-expanded", "true");
  const todayBars = main.getByRole("img", { name: /^Usually on Today/ });
  await expect(todayBars).toBeVisible();
  // Wait until every day's strip has finished opening (MUI marks it MuiCollapse-entered).
  // While they grow, the bar slides out from under the pointer before its tooltip opens.
  await expect(hours.locator(".MuiCollapse-root")).not.toHaveCount(0);
  await expect(hours.locator(".MuiCollapse-root:not(.MuiCollapse-entered)")).toHaveCount(0);

  // Pointing at a bar says which hour it is (#243). Closed hours draw no bar and have no
  // tooltip; MUI puts an open hour's text in `title` until its tooltip opens.
  const bar = todayBars.locator("[title]").first();
  const hour = await bar.getAttribute("title");
  expect(hour).toMatch(/^\d{1,2} (AM|PM)$/);
  // The first open hour is also labelled above its bar.
  await expect(todayBars).toContainText(hour!);
  await bar.hover();
  await expect(page.getByRole("tooltip")).toHaveText(hour!);

  await expect(main.getByText("Wall resets", { exact: true })).toBeVisible();
  await expect(main).toContainText("New climbs, V0 to V6.");

  // Every event is on the Classes tab, under Events.
  await main.getByRole("link", { name: /See all events/ }).click();
  await expect(page).toHaveURL(/\/me\/classes\?view=events/);
  await expect(main.getByTestId("event-row").filter({ hasText: "Fall Send Fest" })).toBeVisible();
  await expect(main.getByRole("button", { name: "Events" })).toHaveAttribute("aria-pressed", "true");

  // Nothing is wider than the phone.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await context.close();
});

test("a climber signs up for a class and cancels, and a full class can't be joined", async ({ browser }) => {
  const { context, page } = await phone(browser);
  await logIn(page, "demo-valid-none", /\/me/);
  await openTab(page, "Classes");
  const main = page.getByRole("main");

  const full = main.getByTestId("class-row").filter({ hasText: "Technique clinic: footwork" });
  await expect(full).toContainText("Full");
  await expect(full.getByRole("button", { name: "Sign up" })).toBeDisabled();

  const club = main.getByTestId("class-row").filter({ hasText: "Youth climbing club" });
  await expect(club).toContainText("6 spots left");
  await club.getByRole("button", { name: "Sign up" }).click();
  await expect(club).toContainText("You're in");

  // Cancel, so the class is as the seed left it for the next run.
  await club.getByRole("button", { name: "Cancel sign-up" }).click();
  await expect(club.getByRole("button", { name: "Sign up" })).toBeVisible();
  await expect(club).toContainText("6 spots left");
  await context.close();
});

test("a manager announces an event and the climber sees it, until it is canceled", async ({ browser }) => {
  const desk = await browser.newPage();
  // Events are for managers and owners to set (#254).
  await logIn(desk, "manager", /\/desk/);
  await desk.getByRole("navigation").getByRole("link", { name: "Calendar", exact: true }).click();
  await expect(desk.getByRole("heading", { name: "Calendar", level: 1 })).toBeVisible();
  // It opens on the Calendar; events have their own tab.
  await expect(desk).toHaveURL(/\/desk\/events\/calendar/);
  await desk.getByRole("tab", { name: "Events" }).click();
  await expect(desk).toHaveURL(/\/desk\/events\/announcements/);
  const deskMain = desk.getByRole("main");

  // A unique name, in two hours, so it sorts ahead of the seeded events.
  const title = `Pop-up meetup ${Date.now()}`;
  await deskMain.getByRole("button", { name: "Announce event" }).click();
  const form = desk.getByRole("dialog", { name: "Announce an event" });
  await form.getByLabel("Name").fill(title);
  await form.getByLabel("Starts").fill(gymLocal(new Date(Date.now() + 2 * 60 * 60 * 1000)));
  await form.getByRole("button", { name: "Announce" }).click();
  await expect(form).toBeHidden();
  await expect(deskMain.getByRole("list", { name: "Events" })).toContainText(title);

  const { context, page } = await phone(desk.context().browser()!);
  await logIn(page, "demo-valid-active", /\/me/);
  await expect(page.getByRole("main").getByTestId("event-banner").filter({ hasText: title })).toBeVisible();

  await deskMain.getByRole("button", { name: `Cancel event: ${title}` }).click();
  const confirm = desk.getByRole("dialog", { name: "Cancel event" });
  await confirm.getByRole("button", { name: "Cancel event" }).click();
  await expect(confirm).toBeHidden();

  await expect(deskMain.getByRole("listitem").filter({ hasText: title })).toContainText("Canceled");

  // No longer announced as on. (Whether it shows as canceled depends on how
  // many events are on; the database tests cover that.)
  await page.reload();
  const banners = page.getByRole("main").getByTestId("event-banner");
  await expect(banners.first()).toBeVisible();
  await expect(banners.filter({ hasText: title }).filter({ hasNotText: "Canceled" })).toHaveCount(0);
  await context.close();
  await desk.close();
});

test("a manager's hours form shows the regular week", async ({ page }) => {
  await logIn(page, "manager", /\/desk/);
  await page.goto("/desk/events/hours");
  // Inside <main>: while the page streams in, a second copy can briefly sit outside it.
  const main = page.getByRole("main");
  await expect(main.getByLabel("Mon opens")).toHaveValue("06:00");
  await expect(main.getByLabel("Sun closes")).toHaveValue("18:00");
  await expect(main.getByRole("list", { name: "Special days" })).toContainText("Staff training day");
});

test("desk staff see the hours, class types and events, but can't change them", async ({ page }) => {
  await logIn(page, "desk", /\/desk/);
  const main = page.getByRole("main");

  await page.goto("/desk/events/hours");
  await expect(main.getByRole("list", { name: "Opening hours" })).toContainText("6 AM");
  await expect(main.getByRole("list", { name: "Special days" })).toContainText("Staff training day");
  await expect(main.getByLabel("Mon opens")).toHaveCount(0);
  await expect(main.getByRole("button", { name: "Save hours" })).toHaveCount(0);
  await expect(main.getByRole("button", { name: /^Cancel|^Remove/ })).toHaveCount(0);

  await page.goto("/desk/events/class-types");
  await expect(main.getByRole("list", { name: "Class types" })).toBeVisible();
  await expect(main.getByRole("button", { name: "Add class type" })).toHaveCount(0);
  await expect(main.getByRole("button", { name: /^(Edit|Archive)/ })).toHaveCount(0);

  await page.goto("/desk/events/announcements");
  await expect(main.getByRole("list", { name: "Events" })).toBeVisible();
  await expect(main.getByRole("button", { name: "Announce event" })).toHaveCount(0);
  await expect(main.getByText("Only managers and owners can change these.")).toBeVisible();

  // Classes and set changes stay with the desk.
  await page.goto("/desk/events/classes");
  await expect(main.getByRole("button", { name: "Schedule a class" })).toBeVisible();
});

test("the desk opens a day on the calendar and finds who is registered", async ({ page }) => {
  await logIn(page, "desk", /\/desk/);
  await page.goto("/desk/events/calendar");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: /^[A-Z][a-z]+ \d{4}$/ })).toBeVisible();
  const panel = main.getByTestId("desk-calendar-day");
  await expect(panel).toContainText("Today");

  // The seed puts Agam Kamran in the yoga class six days from today, with two others. The
  // address opens a day whichever month it falls in.
  const day = (days: number) => gymLocal(new Date(Date.now() + days * 24 * 60 * 60 * 1000)).slice(0, 10);
  await page.goto(`/desk/events/calendar?day=${day(7)}`);
  await expect(main.locator(`#calendar-${day(7)}`)).toHaveAttribute("tabindex", "0");
  if (day(6).slice(0, 7) !== day(7).slice(0, 7)) {
    await main.getByRole("link", { name: "Previous month" }).click();
  }
  await main.locator(`#calendar-${day(6)}`).click();
  await expect(page).toHaveURL(new RegExp(`day=${day(6)}`));
  const yoga = panel.getByRole("listitem").filter({ hasText: "Yoga for climbers" });
  await expect(yoga).toContainText("with Jordan");
  await expect(yoga).toContainText("3 of 12 places taken");
  await expect(panel).toContainText(/Open \d/);
  // The day as a timeline, and who works it: the desk, and Jordan teaching the yoga class.
  await expect(panel.getByTestId("desk-calendar-timeline")).toContainText("Yoga for climbers");
  const staff = panel.getByTestId("desk-calendar-staff");
  await expect(staff).toContainText("Front desk");
  await expect(staff.getByRole("row").filter({ hasText: "Jordan" }).filter({ hasText: "Yoga for climbers" })).toContainText("Teaching");

  // A name opens the climber's account, and Back returns to the same day.
  await yoga.getByRole("link", { name: "Agam Kamran" }).click();
  await expect(page).toHaveURL(/\/desk\/customers\//);
  await expect(page.getByRole("main")).toContainText("Agam Kamran");
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`day=${day(6)}`));
  await expect(yoga).toBeVisible();

  // The arrow keys move between days, across months too.
  await main.locator(`#calendar-${day(6)}`).focus();
  await page.keyboard.press("ArrowRight");
  await expect(main.locator(`#calendar-${day(7)}`)).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect(main.locator(`#calendar-${day(7)}`)).toHaveCount(0);
  await expect(main.getByRole("grid").locator("button:focus")).toHaveCount(1);
  await main.getByRole("link", { name: "Today" }).click();
  await expect(main.locator(`#calendar-${day(0)}`)).toHaveAttribute("aria-current", "date");
});

test("desk staff open a class, add someone, and take them off again", async ({ page }) => {
  await logIn(page, "desk", /\/desk/);
  const main = page.getByRole("main");
  const day = gymLocal(new Date(Date.now() + 6 * 24 * 60 * 60 * 1000)).slice(0, 10);
  await page.goto(`/desk/events/calendar?day=${day}`);
  const panel = main.getByTestId("desk-calendar-day");
  const yoga = panel.getByRole("listitem").filter({ hasText: "Yoga for climbers" });
  await expect(yoga).toContainText("3 of 12 places taken");

  // The timeline block and the details both have the button.
  await expect(panel.getByTestId("desk-calendar-timeline").getByRole("button", { name: "Open class: Yoga for climbers" })).toBeVisible();
  await yoga.getByRole("button", { name: "Open class: Yoga for climbers" }).click();
  const dialog = page.getByRole("dialog", { name: "Yoga for climbers" });
  await expect(dialog).toContainText("3 of 12 places taken");
  await expect(dialog.getByRole("list", { name: "Signed up for Yoga for climbers" })).toContainText("Agam Kamran");

  // Add: search a climber, press Add.
  await dialog.getByLabel("Add attendee").fill("seth miller");
  await dialog.getByRole("button", { name: "Add Seth Miller" }).click();
  await expect(dialog).toContainText("4 of 12 places taken");
  await expect(dialog.getByRole("list", { name: "Signed up for Yoga for climbers" })).toContainText("Seth Miller");

  // Someone already signed up is marked, not offered again.
  await dialog.getByLabel("Add attendee").fill("seth miller");
  await expect(dialog.getByRole("list", { name: "Matching climbers" })).toContainText("Signed up");
  await expect(dialog.getByRole("button", { name: "Add Seth Miller" })).toHaveCount(0);

  // Remove puts it back as the seed left it.
  await dialog.getByRole("button", { name: "Remove Seth Miller from Yoga for climbers" }).click();
  await expect(dialog).toContainText("3 of 12 places taken");
  await expect(dialog.getByRole("list", { name: "Signed up for Yoga for climbers" })).not.toContainText("Seth Miller");
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(yoga).toContainText("3 of 12 places taken");
});

test("the desk calendar marks closed days and fits a phone", async ({ browser }) => {
  const { context, page } = await phone(browser);
  await logIn(page, "desk", /\/desk/);
  // The seed closes the gym four days from today.
  const closed = gymLocal(new Date(Date.now() + 4 * 24 * 60 * 60 * 1000)).slice(0, 10);
  await page.goto(`/desk/events/calendar?day=${closed}`);
  const main = page.getByRole("main");
  const panel = main.getByTestId("desk-calendar-day");
  await expect(panel).toContainText("Closed");
  await expect(panel).toContainText("Staff training day");
  await expect(panel).toContainText("Nothing scheduled");
  await expect(main.locator(`#calendar-${closed}`)).toHaveAccessibleName(/: closed$/);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await context.close();
});

test("a manager adds a class type, schedules a class of it, and a climber can sign up", async ({ browser }) => {
  const desk = await browser.newPage();
  // Class types are for managers and owners (#254); scheduling a class isn't.
  await logIn(desk, "manager", /\/desk/);
  await desk.goto("/desk/events/class-types");
  const deskMain = desk.getByRole("main");
  const name = `Crack climbing ${Date.now()}`;

  await deskMain.getByRole("button", { name: "Add class type" }).click();
  const typeForm = desk.getByRole("dialog", { name: "Add a class type" });
  await typeForm.getByLabel("Name").fill(name);
  await typeForm.getByLabel("Length in minutes").fill("75");
  await typeForm.getByLabel("Places").fill("5");
  await typeForm.getByLabel("Usual instructor").fill("Robin");
  await typeForm.getByRole("button", { name: "Add class type" }).click();
  await expect(typeForm).toBeHidden();
  await expect(deskMain.getByRole("list", { name: "Class types" })).toContainText(name);

  await desk.getByRole("tab", { name: "Classes" }).click();
  await expect(desk).toHaveURL(/\/desk\/events\/classes/);
  await deskMain.getByRole("button", { name: "Schedule a class" }).click();
  const sessionForm = desk.getByRole("dialog", { name: "Schedule a class" });
  await sessionForm.getByLabel("Class type").click();
  await desk.getByRole("option", { name: new RegExp(name) }).click();
  await sessionForm.getByLabel("Starts").fill(gymLocal(new Date(Date.now() + 26 * 60 * 60 * 1000)));
  await sessionForm.getByRole("button", { name: "Schedule" }).click();
  await expect(sessionForm).toBeHidden();
  const scheduled = deskMain.getByRole("listitem").filter({ hasText: name });
  await expect(scheduled).toContainText("with Robin");
  await expect(scheduled).toContainText("0 of 5 signed up");

  // The climber sees it with the type's places, and can sign up.
  const { context, page } = await phone(browser);
  await logIn(page, "demo-valid-active", /\/me/);
  await openTab(page, "Classes");
  const row = page.getByRole("main").getByTestId("class-row").filter({ hasText: name });
  await expect(row).toContainText("5 spots left");
  await row.getByRole("button", { name: "Sign up" }).click();
  await expect(row).toContainText("You're in");
  await desk.reload();
  await expect(scheduled).toContainText("1 of 5 signed up: Demo Valid-Active");

  // Leave the calendar as the seed had it: cancel the class, archive the type.
  await scheduled.getByRole("button", { name: `Cancel class: ${name}` }).click();
  await desk.getByRole("dialog", { name: "Cancel class" }).getByRole("button", { name: "Cancel class" }).click();
  await expect(scheduled).toContainText("Canceled");
  await desk.getByRole("tab", { name: "Class types" }).click();
  await deskMain.getByRole("button", { name: `Archive: ${name}` }).click();
  await desk.getByRole("dialog", { name: "Archive" }).getByRole("button", { name: "Archive" }).click();
  await expect(deskMain.getByRole("list", { name: "Class types" })).not.toContainText(name);
  await context.close();
  await desk.close();
});
