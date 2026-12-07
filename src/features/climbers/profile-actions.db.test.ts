import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/features/auth/queries";
import { db } from "@/lib/db";
import { updateAccountProfile, saveCustomerEmergencyContact, saveCustomerNotes } from "./profile-actions";
import { getAccountProfile, getStaffCustomerDetails } from "./profile-queries";
import { getClimber } from "./queries";

const auth = vi.hoisted(() => ({
  user: null as CurrentUser | null,
  demoId: undefined as string | undefined,
  staff: null as { id: string; gymId: string; role: "DESK" } | null,
  updateUser: vi.fn(),
}));
vi.mock("@/features/auth/queries", () => ({
  getCurrentUser: async () => auth.user,
  getSessionClimberId: async () => auth.demoId ?? auth.user?.climberIds[0],
}));
vi.mock("@/features/auth/session", () => ({ getDemoClimberId: async () => auth.demoId }));
vi.mock("@/features/auth/staff", () => ({
  isStaff: async () => Boolean(auth.staff),
  getStaffContext: async () => auth.staff,
  requireStaff: async () => { if (!auth.staff) throw new Error("redirect /login"); },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { updateUser: auth.updateUser } }),
}));
vi.mock("@/lib/gym", () => ({
  getGymById: async (id: string) => db.gym.findUnique({ where: { id } }),
}));
vi.mock("@/lib/log", () => ({ logEvent: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(`redirect ${url}`); },
}));

const SLUGS = ["test-account-profile-one", "test-account-profile-two"];
let gymId: string;
let otherGymId: string;
const idle = { status: "idle" } as const;
const original = {
  firstName: "Alex", lastName: "Climber", phone: "+12505550100",
  dateOfBirth: new Date("1990-01-01"), emergencyContactName: "Original Contact",
  emergencyContactPhone: "+12505550199",
};
const updated = {
  firstName: " Updated ", lastName: "Customer", phone: "250-555-0101",
  emergencyContactName: "New Contact", emergencyContactPhone: "250-555-0102",
};

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

async function cleanup() {
  const gyms = await db.gym.findMany({ where: { slug: { in: SLUGS } }, select: { id: true } });
  const gymId = { in: gyms.map((gym) => gym.id) };
  await db.waiver.deleteMany({ where: { gymId } });
  await db.climber.deleteMany({ where: { gymId } });
  await db.gym.deleteMany({ where: { id: gymId } });
}

beforeAll(async () => {
  await cleanup();
  gymId = (await db.gym.create({ data: { name: "Account gym one", slug: SLUGS[0] } })).id;
  otherGymId = (await db.gym.create({ data: { name: "Account gym two", slug: SLUGS[1] } })).id;
});
beforeEach(async () => {
  auth.user = null;
  auth.demoId = undefined;
  auth.staff = null;
  auth.updateUser.mockReset().mockResolvedValue({ error: null });
  await db.waiver.deleteMany({ where: { gymId: { in: [gymId, otherGymId] } } });
  await db.climber.deleteMany({ where: { gymId: { in: [gymId, otherGymId] } } });
});
afterAll(async () => {
  await cleanup();
  await db.$disconnect();
});

async function account() {
  const one = await db.climber.create({
    data: { ...original, gymId, authUserId: "profile-account", staffNotes: "First gym only." },
  });
  const two = await db.climber.create({
    data: { ...original, gymId: otherGymId, authUserId: "profile-account", staffNotes: "Second gym only." },
  });
  const unrelated = await db.climber.create({
    data: { ...original, gymId, authUserId: "another-account" },
  });
  auth.user = { authUserId: "profile-account", staff: null, climberIds: [one.id, two.id] };
  return { one, two, unrelated };
}

describe("account settings persistence", () => {
  it("updates every gym for this login, not another account, staff notes or signed waivers", async () => {
    const { one, two, unrelated } = await account();
    const waiver = await db.waiver.create({
      data: {
        gymId, climberId: one.id, version: "v1", signedByName: "Alex Climber",
        emergencyContactName: "Signed Contact", emergencyContactPhone: "+12505550198",
      },
    });
    expect(await updateAccountProfile(idle, form({
      ...updated, authUserId: "another-account", climberId: unrelated.id, staffNotes: "Injected.",
    }))).toMatchObject({ status: "success" });
    const expected = {
      firstName: "Updated", lastName: "Customer", phone: "+12505550101",
      emergencyContactName: "New Contact", emergencyContactPhone: "+12505550102",
    };
    expect(await db.climber.findUnique({ where: { id: one.id } })).toMatchObject({ ...expected, staffNotes: "First gym only." });
    expect(await db.climber.findUnique({ where: { id: two.id } })).toMatchObject({ ...expected, staffNotes: "Second gym only." });
    expect(await db.climber.findUnique({ where: { id: unrelated.id } })).toMatchObject(original);
    expect(await db.waiver.findUnique({ where: { id: waiver.id } })).toEqual(waiver);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("keeps demo account records in sync and initializes a legacy demo identity", async () => {
    const source = await db.climber.create({ data: { ...original, gymId } });
    const copy = await db.climber.create({
      data: { ...original, gymId: otherGymId, authUserId: `demo-customer-${source.id}` },
    });
    auth.demoId = source.id;
    expect(await updateAccountProfile(idle, form(updated))).toMatchObject({ status: "success" });
    const rows = await db.climber.findMany({ where: { id: { in: [source.id, copy.id] } } });
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(row).toMatchObject({
      authUserId: `demo-customer-${source.id}`, firstName: "Updated", emergencyContactName: "New Contact",
    });
    expect(await getAccountProfile()).toMatchObject({ firstName: "Updated", emergencyContactPhone: "+12505550102" });
  });

  it("saves settings in account metadata before the first gym join and reports auth failures", async () => {
    auth.user = { authUserId: "new-account", staff: null, climberIds: [] };
    expect(await updateAccountProfile(idle, form(updated))).toMatchObject({ status: "success" });
    expect(auth.updateUser).toHaveBeenCalledWith({
      data: {
        ...updated, firstName: "Updated", phone: "+12505550101", emergencyContactPhone: "+12505550102",
      },
    });
    auth.updateUser.mockResolvedValue({ error: { code: "unavailable" } });
    expect(await updateAccountProfile(idle, form(updated))).toMatchObject({
      status: "error", message: expect.stringContaining("couldn't save"),
    });
  });

  it("rejects anonymous and invalid submissions without changing stored details", async () => {
    await expect(updateAccountProfile(idle, form(updated))).rejects.toThrow("redirect /login");
    const { one } = await account();
    expect(await updateAccountProfile(idle, form({ ...updated, phone: "12" }))).toMatchObject({
      status: "error", errors: { phone: expect.any(String) }, values: { phone: "12" },
    });
    expect(await db.climber.findUnique({ where: { id: one.id } })).toMatchObject(original);
  });
});

describe("gym-private customer notes", () => {
  it("lets staff save and clear their own gym's notes without exposing them in the shared customer DTO", async () => {
    const { one, two } = await account();
    auth.staff = { id: "staff", gymId, role: "DESK" };
    expect(await saveCustomerNotes(one.id, idle, form({ staffNotes: "  Front desk note.\nSecond line.  " }))).toMatchObject({ status: "success" });
    expect(await getStaffCustomerDetails(one.id)).toMatchObject({
      emergencyContactName: "Original Contact", staffNotes: "Front desk note.\nSecond line.",
    });

    expect((await db.climber.findUniqueOrThrow({ where: { id: two.id } })).staffNotes).toBe("Second gym only.");
    auth.staff = null;
    const customer = await getClimber(one.id);
    expect(customer).toMatchObject({ id: one.id });
    expect(customer).not.toHaveProperty("staffNotes");
    expect(await getAccountProfile()).not.toHaveProperty("staffNotes");
    await expect(getStaffCustomerDetails(one.id)).rejects.toThrow("redirect /login");
    await expect(saveCustomerNotes(one.id, idle, form({ staffNotes: "Not staff." }))).rejects.toThrow("redirect /login");
    auth.staff = { id: "staff", gymId, role: "DESK" };
    expect(await saveCustomerNotes(one.id, idle, form({ staffNotes: "" }))).toMatchObject({ status: "success" });
    expect((await db.climber.findUniqueOrThrow({ where: { id: one.id } })).staffNotes).toBe("");
  });

  it("refuses other gyms and overlong notes without changing the saved note", async () => {
    const { one, two } = await account();
    auth.staff = { id: "staff", gymId, role: "DESK" };
    expect(await getStaffCustomerDetails(two.id)).toBeNull();
    expect(await saveCustomerNotes(two.id, idle, form({ staffNotes: "Wrong gym." }))).toMatchObject({ status: "error" });
    expect(await saveCustomerNotes(one.id, idle, form({ staffNotes: "x".repeat(5001) }))).toMatchObject({ status: "error" });
    expect((await db.climber.findUniqueOrThrow({ where: { id: one.id } })).staffNotes).toBe("First gym only.");
    expect((await db.climber.findUniqueOrThrow({ where: { id: two.id } })).staffNotes).toBe("Second gym only.");
  });
});

describe("staff emergency contact editing", () => {
  it("adds a desk-created customer's contact and refuses invalid or cross-gym changes", async () => {
    const { one, two } = await account();
    const deskCreated = await db.climber.create({
      data: { gymId, firstName: "Desk", lastName: "Customer", dateOfBirth: new Date("1990-01-01") },
    });
    const contact = form({ emergencyContactName: " Desk Contact ", emergencyContactPhone: "250-555-0188", staffNotes: "Injected" });
    await expect(saveCustomerEmergencyContact(deskCreated.id, idle, contact)).rejects.toThrow("redirect /login");
    auth.staff = { id: "staff", gymId, role: "DESK" };
    expect(await saveCustomerEmergencyContact(two.id, idle, contact)).toMatchObject({ status: "error" });
    expect(await saveCustomerEmergencyContact(one.id, idle, form({
      emergencyContactName: "", emergencyContactPhone: "12",
    }))).toMatchObject({ status: "error", errors: { emergencyContactName: expect.any(String), emergencyContactPhone: expect.any(String) } });
    expect(await saveCustomerEmergencyContact(deskCreated.id, idle, contact)).toMatchObject({ status: "success" });
    expect(await db.climber.findUniqueOrThrow({ where: { id: deskCreated.id } })).toMatchObject({
      emergencyContactName: "Desk Contact", emergencyContactPhone: "+12505550188", staffNotes: "",
    });
    const waiver = await db.waiver.create({
      data: { gymId, climberId: one.id, version: "v1", signedByName: "Alex Climber", emergencyContactName: "Signed Contact" },
    });
    expect(await saveCustomerEmergencyContact(one.id, idle, contact)).toMatchObject({ status: "success" });
    expect(await db.climber.findUniqueOrThrow({ where: { id: two.id } })).toMatchObject(original);
    expect(await db.waiver.findUniqueOrThrow({ where: { id: waiver.id } })).toEqual(waiver);
  });
});
