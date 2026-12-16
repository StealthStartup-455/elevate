import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/features/auth/queries";
import { db } from "@/lib/db";
import { joinGym } from "./actions";
import { provisionGym } from "./provision";

const auth = vi.hoisted(() => ({
  user: null as CurrentUser | null,
  demoId: undefined as string | undefined,
  demoIds: [] as string[],
}));
vi.mock("@/features/auth/queries", () => ({ getCurrentUser: async () => auth.user }));
vi.mock("@/features/auth/session", () => ({
  getDemoClimberId: async () => auth.demoId,
  getDemoClimberIds: async () => auth.demoId ? [auth.demoId, ...auth.demoIds] : [],
  setSession: vi.fn(), setActiveClimberSession: vi.fn(), clearSession: vi.fn(), setDeskSession: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Error(`redirect ${url}`); },
}));
vi.mock("@/lib/log", () => ({ logEvent: vi.fn() }));

const SLUGS = ["test-gym-join-source", "test-gym-join-target", "test-gym-provision-retry", "test-gym-provision-recovered"];
let sourceGymId: string;
let targetGymId: string;

async function cleanup() {
  const gyms = await db.gym.findMany({ where: { slug: { in: SLUGS } }, select: { id: true } });
  const gymId = { in: gyms.map((gym) => gym.id) };
  await db.climber.deleteMany({ where: { gymId } });
  await db.staff.deleteMany({ where: { gymId } });
  await db.gym.deleteMany({ where: { id: gymId } });
}

beforeAll(async () => {
  await cleanup();
  sourceGymId = (await db.gym.create({ data: { name: "Join source", slug: SLUGS[0] } })).id;
  targetGymId = (await db.gym.create({ data: { name: "Join target", slug: SLUGS[1] } })).id;
});
beforeEach(async () => {
  auth.user = null;
  auth.demoId = undefined;
  auth.demoIds = [];
  await db.climber.deleteMany({ where: { gymId: { in: [sourceGymId, targetGymId] } } });
});
afterAll(async () => {
  await cleanup();
  await db.$disconnect();
});

const profile = {
  firstName: "Alex", lastName: "Climber", studentId: "V00123456", phone: "+12505550100",
  email: "alex@example.test", dateOfBirth: "1990-01-01",
};

async function concurrentJoins() {
  const results = await Promise.allSettled([
    joinGym(SLUGS[1], new FormData()),
    joinGym(SLUGS[1], new FormData()),
  ]);
  expect(results.map((result) => result.status)).toEqual(["rejected", "rejected"]);
  for (const result of results) {
    if (result.status === "rejected") expect(result.reason.message).toBe("redirect /me/register");
  }
  const climbers = await db.climber.findMany({ where: { gymId: targetGymId } });
  expect(climbers).toHaveLength(1);
  return climbers[0];
}

describe("concurrent gym joins", () => {
  it("keeps simultaneous real joins on one record while permitting family records", async () => {
    auth.user = { authUserId: "test-join-account", staff: null, climberIds: [], customerProfile: profile };
    const climber = await concurrentJoins();
    expect(climber.authUserId).toBe("test-join-account");
    await db.climber.create({
      data: { ...profile, studentId: "V00123457", dateOfBirth: new Date("2015-01-01"), gymId: targetGymId, authUserId: "test-join-account" },
    });
    expect(await db.climber.count({ where: { gymId: targetGymId } })).toBe(2);
  });

  it("reuses a demo record across simultaneous joins and joins from another active gym", async () => {
    const source = await db.climber.create({
      data: { ...profile, dateOfBirth: new Date("1990-01-01"), gymId: sourceGymId },
    });
    auth.demoId = source.id;
    const target = await concurrentJoins();
    expect(target.authUserId).toBe(`demo-customer-${source.id}`);
    auth.demoId = target.id;
    await expect(joinGym(SLUGS[0], new FormData())).rejects.toThrow("redirect /me/register");
    auth.demoId = source.id;
    await expect(joinGym(SLUGS[1], new FormData())).rejects.toThrow("redirect /me/register");
    expect(await db.climber.count({ where: { gymId: targetGymId } })).toBe(1);
    expect(await db.climber.count({ where: { gymId: sourceGymId } })).toBe(1);
  });

  it("reuses remembered demo records created before stable demo identities existed", async () => {
    const data = { ...profile, dateOfBirth: new Date("1990-01-01") };
    const source = await db.climber.create({ data: { ...data, gymId: sourceGymId } });
    const existing = await db.climber.create({ data: { ...data, gymId: targetGymId } });
    auth.demoId = source.id;
    auth.demoIds = [existing.id];
    await expect(joinGym(SLUGS[1], new FormData())).rejects.toThrow("redirect /me/register");
    const rows = await db.climber.findMany({ where: { gymId: targetGymId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: existing.id, authUserId: `demo-customer-${source.id}` });
  });

  it.each(["real", "demo"])("does not claim another climber's student ID during a %s join", async (mode) => {
    const data = { ...profile, dateOfBirth: new Date("1990-01-01") };
    const existing = await db.climber.create({ data: { ...data, gymId: targetGymId } });
    if (mode === "demo") {
      auth.demoId = (await db.climber.create({ data: { ...data, gymId: sourceGymId } })).id;
    } else {
      auth.user = { authUserId: "test-join-account", staff: null, climberIds: [], customerProfile: profile };
    }
    // The same person at the gym also draws the possible-duplicate warning
    // first; confirming it reaches the student ID guard, which still holds.
    await expect(joinGym(SLUGS[1], confirmed())).rejects.toThrow("redirect /me/explore?error=student-id-taken");
    const rows = await db.climber.findMany({ where: { gymId: targetGymId } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: existing.id, authUserId: null });
  });
});

function confirmed(): FormData {
  const data = new FormData();
  data.set("confirmDuplicate", "yes");
  return data;
}

// A customer the desk added earlier, with their own login-less record (#234).
function deskRecord(gymId: string, overrides: Partial<{ firstName: string; lastName: string; phone: string; dateOfBirth: Date; studentId: string }> = {}) {
  return db.climber.create({
    data: {
      gymId,
      firstName: profile.firstName,
      lastName: profile.lastName,
      phone: profile.phone,
      dateOfBirth: new Date(profile.dateOfBirth),
      studentId: "V00999001",
      ...overrides,
    },
  });
}

describe("warning before joining as a second record", () => {
  it.each(["real", "demo"])("warns generically and creates nothing in a %s join, then joins anyway when confirmed", async (mode) => {
    const desk = await deskRecord(targetGymId);
    if (mode === "demo") {
      auth.demoId = (await db.climber.create({ data: { ...profile, dateOfBirth: new Date("1990-01-01"), gymId: sourceGymId } })).id;
    } else {
      auth.user = { authUserId: "test-join-account", staff: null, climberIds: [], customerProfile: profile };
    }
    const result = await joinGym(SLUGS[1], new FormData());
    // Only a flag: no name, id, phone, birthday or membership of the desk record.
    expect(result).toEqual({ status: "possible-duplicate" });
    expect(await db.climber.count({ where: { gymId: targetGymId } })).toBe(1);

    // Confirming joins as a new record; the desk's record is never claimed.
    await expect(joinGym(SLUGS[1], confirmed())).rejects.toThrow("redirect /me/register");
    const rows = await db.climber.findMany({ where: { gymId: targetGymId }, orderBy: { createdAt: "asc" } });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ id: desk.id, authUserId: null });
    expect(rows[1].id).not.toBe(desk.id);
  });

  it("warns when a demo sign-up in the gym itself finishes joining it, and never merges it with the desk's record", async () => {
    const desk = await deskRecord(targetGymId);
    // A demo sign-up is made before the person picks a gym, in the demo gym.
    const pending = await db.climber.create({
      data: { ...profile, studentId: "V00999010", dateOfBirth: new Date("1990-01-01"), gymId: targetGymId, onboardingComplete: false },
    });
    auth.demoId = pending.id;
    expect(await joinGym(SLUGS[1], new FormData())).toEqual({ status: "possible-duplicate" });
    expect(await db.climber.findUniqueOrThrow({ where: { id: pending.id } })).toMatchObject({ onboardingComplete: false });

    await expect(joinGym(SLUGS[1], confirmed())).rejects.toThrow("redirect /me/register");
    expect(await db.climber.findUniqueOrThrow({ where: { id: pending.id } })).toMatchObject({ onboardingComplete: true });
    expect(await db.climber.findUniqueOrThrow({ where: { id: desk.id } })).toMatchObject({ authUserId: null });
    expect(await db.climber.count({ where: { gymId: targetGymId } })).toBe(2);
  });

  it("matches on the phone or the birthday with the same name, ignoring case", async () => {
    await deskRecord(targetGymId, { firstName: "ALEX", lastName: "climber", dateOfBirth: new Date("1985-05-05") });
    auth.user = { authUserId: "test-join-account", staff: null, climberIds: [], customerProfile: profile };
    expect(await joinGym(SLUGS[1], new FormData())).toEqual({ status: "possible-duplicate" });
  });

  it("does not warn for family or unrelated people: another name, or the same name with neither phone nor birthday", async () => {
    // A child sharing the parent's phone, and a stranger with the same name.
    await deskRecord(targetGymId, { firstName: "Sam", dateOfBirth: new Date("2015-01-01"), studentId: "V00999002" });
    await deskRecord(targetGymId, { phone: "+12505559999", dateOfBirth: new Date("1970-01-01"), studentId: "V00999003" });
    auth.user = { authUserId: "test-join-account", staff: null, climberIds: [], customerProfile: profile };
    await expect(joinGym(SLUGS[1], new FormData())).rejects.toThrow("redirect /me/register");
    expect(await db.climber.count({ where: { gymId: targetGymId } })).toBe(3);
  });

  it("never warns about the login's own records, so joins stay idempotent and a family login keeps working", async () => {
    auth.user = { authUserId: "test-join-account", staff: null, climberIds: [], customerProfile: profile };
    await expect(joinGym(SLUGS[1], new FormData())).rejects.toThrow("redirect /me/register");
    // The same login again returns to its own record, with no warning and no second one.
    await expect(joinGym(SLUGS[1], new FormData())).rejects.toThrow("redirect /me/register");
    expect(await db.climber.count({ where: { gymId: targetGymId } })).toBe(1);
  });

  it("only looks inside the gym being joined", async () => {
    await deskRecord(sourceGymId);
    auth.user = { authUserId: "test-join-account", staff: null, climberIds: [], customerProfile: profile };
    await expect(joinGym(SLUGS[1], new FormData())).rejects.toThrow("redirect /me/register");
    expect(await db.climber.count({ where: { gymId: targetGymId } })).toBe(1);
  });

  it("never links a record by student ID or matching details: a matching record owned by another login stays theirs", async () => {
    const other = await deskRecord(targetGymId);
    await db.climber.update({ where: { id: other.id }, data: { authUserId: "someone-else" } });
    auth.user = { authUserId: "test-join-account", staff: null, climberIds: [], customerProfile: profile };
    expect(await joinGym(SLUGS[1], new FormData())).toEqual({ status: "possible-duplicate" });
    expect(await db.climber.findUniqueOrThrow({ where: { id: other.id } })).toMatchObject({ authUserId: "someone-else" });
  });
});

describe("recoverable gym provisioning", () => {
  it("creates only one owner and gym when confirmation or login is retried concurrently", async () => {
    const gym = { gymName: "Test gym provision retry", ownerName: "Owner", timeZone: "America/Vancouver" };
    const results = await Promise.all([
      provisionGym("test-provision-owner", gym), provisionGym("test-provision-owner", gym),
    ]);
    expect(results[0]).toHaveProperty("gymId");
    expect(results[1]).toEqual(results[0]);
    expect(await db.gym.count({ where: { slug: SLUGS[2] } })).toBe(1);
    expect(await db.staff.count({ where: { authUserId: "test-provision-owner" } })).toBe(1);
  });

  it("allows a confirmed owner to retry a taken name without losing their account", async () => {
    const taken = { gymName: "Test gym join source", ownerName: "Owner", timeZone: "America/Vancouver" };
    expect(await provisionGym("test-retry-after-conflict", taken)).toMatchObject({ error: expect.stringMatching(/name is taken/) });
    expect(await db.staff.count({ where: { authUserId: "test-retry-after-conflict" } })).toBe(0);
    const retry = await provisionGym("test-retry-after-conflict", { ...taken, gymName: "Test gym provision recovered" });
    expect(retry).toHaveProperty("gymId");
    expect(await db.staff.count({ where: { authUserId: "test-retry-after-conflict" } })).toBe(1);
  });
});
