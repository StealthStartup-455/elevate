import { expect as baseExpect, test, type Locator, type Page } from "@playwright/test";
import { openTab, signUpDemoCustomer } from "./climber";
import { signWaiverForm } from "./sign-waiver";

test.use({ actionTimeout: 15_000 });
const expect = baseExpect.configure({ timeout: 15_000 });

async function screenshots(page: Page, name: string) {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    const path = test.info().outputPath(`${name}-${colorScheme}.png`);
    await page.screenshot({ path, fullPage: true });
    await test.info().attach(`${name}-${colorScheme}`, { path, contentType: "image/png" });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
}

test("account settings sync across gyms while customer notes stay private to each gym", async ({ browser }) => {
  test.setTimeout(180_000);
  const customerContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
  const ownerContext = await browser.newContext();
  const deskContext = await browser.newContext();
  const customer = await customerContext.newPage();
  const owner = await ownerContext.newPage();
  const desk = await deskContext.newPage();
  const unique = Date.now();
  const gymName = `Contact Gym ${unique}`;
  const lastName = `Profile${unique}`;
  const note = "Ask the customer to collect their lost chalk bag.";
  try {
    await signUpDemoCustomer(customer, {
      firstName: "Alex", lastName, phone: "2505550100", dateOfBirth: "1990-01-01",
    });

    const firstId = (await customerContext.cookies()).find((cookie) => cookie.name === "elevate_mock_user")?.value;
    expect(firstId).toBeTruthy();
    await customer.goto("/me/waiver");
    await signWaiverForm(customer);
    await expect(customer.getByText(/You.re all set/)).toBeVisible();

    await owner.goto("/gym/signup");
    const ownerMain = owner.getByRole("main");
    await ownerMain.getByRole("textbox", { name: "Gym name", exact: true }).fill(gymName);
    await ownerMain.getByRole("textbox", { name: "Your name", exact: true }).fill("Gym Owner");
    await ownerMain.getByRole("textbox", { name: "Email", exact: true }).fill(`profile-${unique}@example.test`);
    await ownerMain.getByLabel("Password").fill("owner-password");
    await ownerMain.getByRole("button", { name: "Create gym", exact: true }).click();
    await expect(owner).toHaveURL(/\/desk$/, { timeout: 30_000 });
    await owner.goto("/desk/waivers/edit");
    await owner.getByRole("textbox", { name: "Title", exact: true }).fill("Contact gym waiver");
    await owner.getByRole("textbox", { name: "Text", exact: true }).fill("Climbing carries risks.");
    await owner.getByRole("textbox", { name: "Rules", exact: true }).fill("I understand the risks.");
    await owner.getByRole("checkbox", { name: "I understand every climber will have to sign again.", exact: true }).check();
    await owner.getByRole("button", { name: "Publish v1", exact: true }).click();
    await expect(owner).toHaveURL(/\/desk\/waivers\?published=v1$/);

    await customer.goto("/me/explore");
    await customer.getByRole("searchbox", { name: "Search gyms" }).fill(gymName);
    await customer.getByRole("button", { name: gymName, exact: true }).click();
    await expect(customer).toHaveURL(/\/me\/register$/);
    const secondId = (await customerContext.cookies()).find((cookie) => cookie.name === "elevate_mock_user")?.value;
    expect(secondId).toBeTruthy();
    expect(secondId).not.toBe(firstId);

    await customer.goto("/me/membership");
    await expect(customer.getByRole("button", { name: "Log out", exact: true })).toHaveCount(0);
    await expect(customer.getByRole("main").getByRole("link", { name: "Account settings", exact: true })).toHaveCount(0);
    await openTab(customer, "Account settings");
    await expect(customer).toHaveURL(/\/me\/settings$/);
    const settings = customer.getByRole("main");
    await expect(settings.getByRole("textbox", { name: "Emergency contact name", exact: true })).toHaveValue("Jordan Test");
    await expect(customer.getByRole("button", { name: "Log out", exact: true })).toHaveCount(1);
    await settings.getByRole("textbox", { name: "First name", exact: true }).fill("Updated");
    await settings.getByRole("textbox", { name: "Phone number", exact: true }).fill("12");
    await settings.getByRole("button", { name: "Save account settings" }).click();
    await expect(settings.getByText("Enter a valid phone number, including area code.")).toBeVisible();
    await expect(settings.getByRole("textbox", { name: "First name", exact: true })).toHaveValue("Updated");
    await settings.getByRole("textbox", { name: "Phone number", exact: true }).fill("2505550101");
    await settings.getByRole("textbox", { name: "Emergency contact name", exact: true }).fill("Jordan Contact");
    await settings.getByRole("textbox", { name: "Emergency contact phone number", exact: true }).fill("2505550102");
    await settings.getByRole("button", { name: "Save account settings" }).click();
    await expect(settings.getByText("Account settings saved.", { exact: true })).toBeVisible();
    await screenshots(customer, "account-settings-mobile");
    await customer.goto("/me/membership");
    expect(await customer.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await openTab(customer, "Check in");
    await customer.goto("/me/waiver");
    await expect(customer.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("Jordan Contact");
    await expect(customer.getByRole("textbox", { name: "Phone number", exact: true })).toHaveValue("250-555-0102");

    await customer.getByRole("button", { name: gymName, exact: true }).click();
    await customer.getByRole("menuitem", { name: "Elevate Demo Gym", exact: true }).click();
    await expect(customer).toHaveURL(/\/me$/);
    await customer.goto("/me/settings");
    await expect(settings.getByRole("textbox", { name: "First name", exact: true })).toHaveValue("Updated");
    await expect(settings.getByRole("textbox", { name: "Phone number", exact: true })).toHaveValue("250-555-0101");
    await expect(settings.getByRole("textbox", { name: "Emergency contact name", exact: true })).toHaveValue("Jordan Contact");

    await owner.goto(`/desk/customers/${secondId}`);
    await expect(ownerMain.getByRole("heading", { name: `Updated ${lastName}`, exact: true })).toBeVisible();
    await expect(ownerMain.getByText("Jordan Contact", { exact: true })).toBeVisible();
    await expect(ownerMain.getByText("250-555-0102", { exact: true })).toBeVisible();
    await ownerMain.getByRole("textbox", { name: "Customer notes", exact: true }).fill(note);
    await ownerMain.getByRole("button", { name: "Save notes", exact: true }).click();
    await expect(ownerMain.getByText("Notes saved.", { exact: true })).toBeVisible();
    await owner.reload();
    await expect(ownerMain.getByRole("textbox", { name: "Customer notes", exact: true })).toHaveValue(note);
    await ownerMain.getByRole("button", { name: "Edit emergency contact", exact: true }).click();
    await ownerMain.getByRole("textbox", { name: "Emergency contact name", exact: true }).fill("Desk Contact");
    await ownerMain.getByRole("textbox", { name: "Emergency contact phone number", exact: true }).fill("12");
    await ownerMain.getByRole("button", { name: "Save emergency contact", exact: true }).click();
    await expect(ownerMain.getByText("Enter a valid phone number, including area code.")).toBeVisible();
    await ownerMain.getByRole("textbox", { name: "Emergency contact phone number", exact: true }).fill("2505550103");
    await ownerMain.getByRole("button", { name: "Save emergency contact", exact: true }).click();
    await expect(ownerMain.getByText("Emergency contact saved.", { exact: true })).toBeVisible();
    await ownerMain.getByRole("button", { name: "Edit emergency contact", exact: true }).click();
    await ownerMain.getByRole("textbox", { name: "Emergency contact phone number", exact: true }).fill("12");
    await ownerMain.getByRole("button", { name: "Save emergency contact", exact: true }).click();
    await expect(ownerMain.getByText("Enter a valid phone number, including area code.")).toBeVisible();
    await ownerMain.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(ownerMain.getByText("Desk Contact", { exact: true })).toBeVisible();
    await owner.reload();
    await expect(ownerMain.getByText("Desk Contact", { exact: true })).toBeVisible();
    await screenshots(owner, "staff-customer-profile");

    await owner.goto(`/desk?climber=${secondId}`);
    const panel = owner.getByRole("complementary");
    await expect(panel.getByRole("textbox", { name: "Customer notes", exact: true })).toHaveValue(note);
    await expect(panel.getByText("Desk Contact", { exact: true })).toBeVisible();
    await panel.getByRole("button", { name: "Edit emergency contact", exact: true }).click();
    await panel.getByRole("textbox", { name: "Emergency contact name", exact: true }).fill("Panel Contact");
    await owner.keyboard.press("Escape");
    await expect(panel).toBeVisible();
    await panel.getByRole("button", { name: "Save emergency contact", exact: true }).click();
    await expect(panel.getByText("Panel Contact", { exact: true })).toBeVisible();
    await panel.getByRole("textbox", { name: "Customer notes", exact: true }).scrollIntoViewIfNeeded();
    await expect(panel.getByRole("textbox", { name: "Customer notes", exact: true })).toBeInViewport();
    await panel.getByRole("textbox", { name: "Customer notes", exact: true }).fill(`${note}\nChecked at the front desk.`);
    await owner.keyboard.press("Escape");
    await expect(panel).toBeVisible();
    await panel.getByRole("button", { name: "Save notes", exact: true }).click();
    await expect(panel.getByText("Notes saved.", { exact: true })).toBeVisible();
    await screenshots(owner, "check-in-customer-notes");
    await owner.keyboard.press("Escape");
    await expect(panel).toBeHidden();

    await desk.goto("/login");
    await desk.getByRole("textbox", { name: "Email", exact: true }).fill("desk");
    await desk.getByLabel("Password").fill("desk");
    await desk.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(desk).toHaveURL(/\/desk$/);
    await desk.goto(`/desk/customers/${firstId}`);
    await expect(desk.getByRole("main").getByText("Jordan Contact", { exact: true })).toBeVisible();
    await expect(desk.getByRole("main").getByRole("textbox", { name: "Customer notes", exact: true })).toHaveValue("");
    await expect(desk.getByRole("main").getByRole("heading", { name: `Updated ${lastName}`, exact: true })).toBeVisible();
    const response = await customer.goto("/me");
    if (!response) throw new Error("Customer page did not return a response.");
    expect(await response.text()).not.toContain(note);
    await expect(customer.getByRole("heading", { name: "Staff notes", exact: true })).toHaveCount(0);
  } finally {
    await customerContext.close();
    await ownerContext.close();
    await deskContext.close();
  }
});

test("desk refreshes adopt saved contacts and notes without replacing active drafts", async ({ browser }) => {
  test.setTimeout(180_000);
  const customerContext = await browser.newContext();
  const staffContext = await browser.newContext();
  try {
    const customer = await customerContext.newPage();
    await signUpDemoCustomer(customer, {
      firstName: "Refresh", lastName: `Profile${Date.now()}`, phone: "2505550100", dateOfBirth: "1990-01-01",
    });
    const climberId = (await customerContext.cookies()).find((cookie) => cookie.name === "elevate_mock_user")?.value;
    expect(climberId).toBeTruthy();
    const desk = await staffContext.newPage();
    await desk.goto("/login");
    await desk.getByRole("textbox", { name: "Email", exact: true }).fill("desk");
    await desk.getByLabel("Password").fill("desk");
    await desk.getByRole("button", { name: "Log in", exact: true }).click();
    await expect(desk).toHaveURL(/\/desk$/);
    await desk.goto(`/desk?climber=${climberId}`);
    const panel = desk.getByRole("complementary");
    const notes = panel.getByRole("textbox", { name: "Customer notes", exact: true });

    async function saveContact(scope: Locator, name: string) {
      await scope.getByRole("button", { name: "Edit emergency contact", exact: true }).click();
      await scope.getByRole("textbox", { name: "Emergency contact name", exact: true }).fill(name);
      await scope.getByRole("textbox", { name: "Emergency contact phone number", exact: true }).fill("2505550101");
      await scope.getByRole("button", { name: "Save emergency contact", exact: true }).click();
      await expect(scope.getByText(name, { exact: true })).toBeVisible();
    }
    async function saveNotes(scope: Locator, value: string) {
      await scope.getByRole("textbox", { name: "Customer notes", exact: true }).fill(value);
      await scope.getByRole("button", { name: "Save notes", exact: true }).click();
      await expect(scope.locator('form[data-climber-profile-editing="true"]')).toHaveCount(0);
      await expect(scope.getByText("Notes saved.", { exact: true })).toBeVisible();
    }
    async function refreshPanel() {
      const response = desk.waitForResponse((response) =>
        response.request().method() === "POST" && Boolean(response.request().headers()["next-action"]),
      );
      await desk.evaluate(() => window.dispatchEvent(new Event("focus")));
      await response;
    }

    await saveContact(panel, "First desk contact");
    await saveNotes(panel, "First desk notes.");
    const otherDesk = await staffContext.newPage();
    await otherDesk.goto(`/desk/customers/${climberId}`);
    const otherMain = otherDesk.getByRole("main");
    await saveContact(otherMain, "Other desk contact");
    await saveNotes(otherMain, "Other desk notes.");
    await refreshPanel();
    await expect(panel.getByText("Other desk contact", { exact: true })).toBeVisible();
    await expect(notes).toHaveValue("Other desk notes.");
    await panel.getByRole("button", { name: "Edit emergency contact", exact: true }).click();
    const contactName = panel.getByRole("textbox", { name: "Emergency contact name", exact: true });
    await expect(contactName).toHaveValue("Other desk contact");
    await contactName.fill("Unsaved contact draft");
    await notes.fill("Unsaved notes draft.");

    await saveContact(otherMain, "Latest saved contact");
    await saveNotes(otherMain, "Latest saved notes.");
    await refreshPanel();
    await expect(contactName).toHaveValue("Unsaved contact draft");
    await panel.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(panel.getByText("Latest saved contact", { exact: true })).toBeVisible();
    await expect(notes).toHaveValue("Unsaved notes draft.");
    await panel.getByRole("button", { name: "Edit emergency contact", exact: true }).click();
    await expect(contactName).toHaveValue("Latest saved contact");
    await panel.getByRole("button", { name: "Cancel", exact: true }).click();
    await notes.fill("Latest saved notes.");
    await expect(panel.locator('[data-climber-profile-editing="true"]')).toHaveCount(0);
    await saveNotes(otherMain, "New notes after discarding the draft.");
    await refreshPanel();
    await expect(notes).toHaveValue("New notes after discarding the draft.");
    await screenshots(desk, "refreshed-customer-details");
    await desk.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  } finally {
    await customerContext.close();
    await staffContext.close();
  }
});
