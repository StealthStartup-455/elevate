// Needs a Postgres database with the migrations applied (DATABASE_URL).
// Run with `npm run test:db`; CI runs it against its own database.
// The desk's day of check-ins (#168): the gym's day in its time zone, gym
// isolation, paging, and what each row says.
import "dotenv/config";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { ensureDemoDay } from "./demo-day";
import { getFrontDeskBusyness } from "@/features/analytics/queries";
import { randomStudentId } from "@/features/climbers/student-id";

const SLUG = "test-desk-day";
const OTHER_SLUG = "test-desk-day-other";
const auth = vi.hoisted(() => ({ staff: true, gymId: "" }));

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/features/auth/staff", () => ({
  isStaff: async () => auth.staff,
  getStaffContext: async () =>
    auth.staff ? { id: null, gymId: auth.gymId, role: "DESK" } : null,
  requireStaff: async () => {
    if (!auth.staff) throw new Error("redirect /login");
  },
}));
vi.mock("@/features/auth/queries", () => ({
  getCurrentUser: async () => null,
  getSessionClimberId: async () => null,
}));
vi.mock("@/features/auth/session", () => ({ getDemoClimberId: async () => null }));
// Uncached here, so each test sees the gym it just set up.
vi.mock("@/lib/gym", () => ({
  getGymById: async (id: string) => db.gym.findUnique({ where: { id } }),
}));

const { getDeskDay } = await import("./queries");

const DAY_MS = 24 * 3_600_000;
// A past day in Victoria: midnight to midnight is 07:00Z to 07:00Z next day.
const DAY = "2026-10-20";
const at = (iso: string) => new Date(iso);

let gymId = "";
let otherGymId = "";

beforeAll(async () => {
  await cleanUp();
  gymId = (await db.gym.create({ data: { name: "Desk day test gym", slug: SLUG } })).id;
  otherGymId = (await db.gym.create({ data: { name: "Other desk day gym", slug: OTHER_SLUG } })).id;
});

beforeEach(async () => {
  auth.staff = true;
  auth.gymId = gymId;
  for (const id of [gymId, otherGymId]) await clearGym(id);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

afterAll(async () => {
  await cleanUp();
  await db.$disconnect();
});

async function clearGym(id: string) {
  const where = { where: { gymId: id } };
  await db.checkIn.deleteMany(where);
  await db.pass.deleteMany(where);
  // Staff who revoked a pass; the pass goes first.
  await db.staff.deleteMany(where);
  await db.waiver.deleteMany(where);
  // Labels point at climbers, so they go first.
  await db.climberLabel.deleteMany(where);
  await db.gymLabel.deleteMany(where);
  await db.climber.deleteMany(where);
}

/** Puts a label on a climber; `removed` makes it one staff took off. */
async function label(climberId: string, name: string, { gym = gymId, removed = false } = {}) {
  const { id } = await db.gymLabel.create({ data: { gymId: gym, name, key: name.toLowerCase() } });
  await db.climberLabel.create({
    data: { gymId: gym, climberId, labelId: id, removedAt: removed ? new Date() : null },
  });
}

async function cleanUp() {
  for (const slug of [SLUG, OTHER_SLUG]) {
    const gym = await db.gym.findUnique({ where: { slug } });
    if (!gym) continue;
    await clearGym(gym.id);
    await db.gym.delete({ where: { id: gym.id } });
  }
}

// A climber with a waiver signed a month ago (good for most of a year) and,
// by default, an active membership.
async function climber(
  firstName: string,
  lastName: string,
  { gym = gymId, member = true }: { gym?: string; member?: boolean } = {},
): Promise<string> {
  const { id } = await db.climber.create({
    data: { studentId: randomStudentId(), gymId: gym, firstName, lastName, dateOfBirth: at("1995-01-01T00:00:00Z") },
  });
  await db.waiver.create({
    data: {
      gymId: gym,
      climberId: id,
      version: "v1",
      signedByName: `${firstName} ${lastName}`,
      signedAt: new Date(Date.now() - 30 * DAY_MS),
    },
  });
  if (member) {
    await db.pass.create({
      data: {
        gymId: gym,
        climberId: id,
        kind: "MEMBERSHIP",
        startsAt: at("2026-01-01T00:00:00Z"),
        expiresAt: new Date(Date.now() + 60 * DAY_MS),
      },
    });
  }
  return id;
}

function checkIn(climberId: string, when: string, gym = gymId) {
  return db.checkIn.create({
    data: { gymId: gym, climberId, checkedInAt: at(when), method: "FRONT_DESK" },
  });
}

describe("getDeskDay", () => {
  it("keeps daily demo attendance, the table and new check-ins connected", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("MOCK_BUSYNESS_SCENARIO", "quiet");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-04T19:00:00Z"));
    const id = await climber("Demo", "Starter");
    await db.climber.update({ where: { id }, data: { externalId: "climber-1" } });
    const gym = await db.gym.findUniqueOrThrow({ where: { id: gymId } });
    const now = new Date();
    const demo = { ...gym, slug: "demo-gym" };
    // Two desks arriving together and a later refresh must not add more people.
    await Promise.all([ensureDemoDay(demo, now), ensureDemoDay(demo, now)]);
    await ensureDemoDay(demo, new Date(now.getTime() + 60_000));
    const before = await getDeskDay({}, now);
    expect(before.total).toBe(4);
    expect(before.hourly.reduce((a, b) => a + b, 0)).toBe(4);
    expect(await getFrontDeskBusyness(gymId)).toMatchObject({ count: 4, sampleCount: 4 });

    const examples = new Map(before.rows.map((r) => [r.lastName, r]));
    expect(examples.get("Employee")).toMatchObject({ badge: "EMPLOYEE", message: { text: "Nothing to note", tone: "ok" } });
    expect(examples.get("Day pass")).toMatchObject({ badge: "DAY_PASS", waiver: { text: "Valid" } });
    expect(examples.get("Expired waiver")).toMatchObject({ waiver: { text: "Expired" }, message: { text: "Waiver expired" } });

    const arrival = await climber("New", "Arrival");
    await checkIn(arrival, now.toISOString());
    const after = await getDeskDay({}, now);
    expect(after.total).toBe(5);
    expect(after.hourly.reduce((a, b) => a + b, 0)).toBe(5);
    expect(await getFrontDeskBusyness(gymId)).toMatchObject({ count: 5, sampleCount: 4 });

    // Saved visits age out and their timestamps never move, but the window is
    // topped up: two hours on, the sample climber is back with a new visit,
    // so the header doesn't drop to 0 partway through a demo.
    const firstVisits = await db.checkIn.findMany({ where: { gymId }, orderBy: { id: "asc" } });
    const later = new Date(now.getTime() + 121 * 60_000);
    vi.setSystemTime(later);
    await Promise.all([ensureDemoDay(demo, later), ensureDemoDay(demo, later)]);
    expect(await db.checkIn.count({ where: { gymId } })).toBe(6);
    for (const v of firstVisits) {
      expect((await db.checkIn.findUniqueOrThrow({ where: { id: v.id } })).checkedInAt).toEqual(v.checkedInAt);
    }
    expect(await getFrontDeskBusyness(gymId)).toMatchObject({ count: 1, sampleCount: 1 });
    // While the window is full, refreshing adds nobody.
    await ensureDemoDay(demo, new Date(later.getTime() + 60_000));
    expect(await db.checkIn.count({ where: { gymId } })).toBe(6);

    // The next local day gets its own starting attendance, preserving history.
    const tomorrow = new Date(now.getTime() + DAY_MS);
    vi.setSystemTime(tomorrow);
    await ensureDemoDay(demo, tomorrow);
    expect((await getDeskDay({}, tomorrow)).total).toBe(4);
    expect((await getDeskDay({ date: before.day }, tomorrow)).total).toBe(6);
    expect(await getFrontDeskBusyness(gymId)).toMatchObject({ count: 4, sampleCount: 4 });
  });

  it("never populates attendance in production or an unrelated gym", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("MOCK_BUSYNESS_SCENARIO", "moderate");
    const id = await climber("Demo", "Guard");
    await db.climber.update({ where: { id }, data: { externalId: "climber-1" } });
    const gym = await db.gym.findUniqueOrThrow({ where: { id: gymId } });
    vi.stubEnv("APP_ENV", "production");
    await ensureDemoDay({ ...gym, slug: "demo-gym" }, new Date());
    vi.stubEnv("APP_ENV", "test");
    await ensureDemoDay(gym, new Date());
    vi.stubEnv("MOCK_BUSYNESS_SCENARIO", "none");
    await ensureDemoDay({ ...gym, slug: "demo-gym" }, new Date());
    expect(await db.checkIn.count({ where: { gymId } })).toBe(0);
  });

  it("reads the gym's day in its time zone, not UTC's", async () => {
    const id = await climber("Jose", "Garcia");
    await checkIn(id, "2026-10-20T06:59:00Z"); // Oct 19, 11:59 p.m.
    const first = await checkIn(id, "2026-10-20T07:00:00Z"); // Oct 20, midnight
    const last = await checkIn(id, "2026-10-21T06:59:00Z"); // Oct 20, 11:59 p.m.
    await checkIn(id, "2026-10-21T07:00:00Z"); // Oct 21, midnight

    const day = await getDeskDay({ date: DAY });
    expect(day.day).toBe(DAY);
    expect(day.rows.map((r) => r.id)).toEqual([last.id, first.id]);
    expect(day.total).toBe(2);
    expect(day.hourly[0]).toBe(1);
    expect(day.hourly[23]).toBe(1);
  });

  it("shows only the signed-in staff member's gym", async () => {
    const ours = await climber("Sam", "Singh");
    const theirs = await climber("Sam", "Elsewhere", { gym: otherGymId });
    await checkIn(ours, "2026-10-20T19:00:00Z");
    await checkIn(theirs, "2026-10-20T19:00:00Z", otherGymId);
    await checkIn(theirs, "2026-10-20T20:00:00Z", otherGymId);

    const day = await getDeskDay({ date: DAY });
    expect(day.rows.map((r) => r.lastName)).toEqual(["Singh"]);
    expect(day.total).toBe(1);

    auth.gymId = otherGymId;
    const other = await getDeskDay({ date: DAY });
    expect(other.rows.map((r) => r.lastName)).toEqual(["Elsewhere", "Elsewhere"]);
  });

  // Labels (#157). The issue number stays out of the test name: lint reads "#157" in a string as a color.
  it("shows each row's labels as they are now, A to Z, and only this gym's", async () => {
    const sam = await climber("Sam", "Singh");
    const jo = await climber("Jo", "Unlabelled");
    const theirs = await climber("Sam", "Elsewhere", { gym: otherGymId });
    await label(sam, "Must retest belay");
    await label(sam, "Ask for ID");
    await label(sam, "Old note", { removed: true });
    await label(theirs, "Banned", { gym: otherGymId });
    await checkIn(sam, "2026-10-20T19:00:00Z");
    await checkIn(sam, "2026-10-20T21:00:00Z");
    await checkIn(jo, "2026-10-20T20:00:00Z");
    await checkIn(theirs, "2026-10-20T19:00:00Z", otherGymId);

    const day = await getDeskDay({ date: DAY });
    const names = (lastName: string) =>
      day.rows.filter((r) => r.lastName === lastName).map((r) => r.labels.map((l) => l.name));
    // Both of Sam's visits show his labels; the one staff took off doesn't.
    expect(names("Singh")).toEqual([
      ["Ask for ID", "Must retest belay"],
      ["Ask for ID", "Must retest belay"],
    ]);
    expect(names("Unlabelled")).toEqual([[]]);
    expect(day.rows.flatMap((r) => r.labels.map((l) => l.name))).not.toContain("Banned");
  });

  it("is staff only", async () => {
    auth.staff = false;
    await expect(getDeskDay({ date: DAY })).rejects.toThrow("redirect /login");
  });

  it("pages 25 at a time, newest first, without losing rows that share a time", async () => {
    const ids = [];
    for (let i = 0; i < 6; i++) ids.push(await climber(`Climber${i}`, "Paging"));
    // 30 check-ins, five at each of six times.
    for (let i = 0; i < 30; i++) {
      await checkIn(ids[i % 6], `2026-10-20T${String(15 + Math.floor(i / 5)).padStart(2, "0")}:00:00Z`);
    }

    const one = await getDeskDay({ date: DAY, page: "1" });
    const two = await getDeskDay({ date: DAY, page: "2" });
    expect(one).toMatchObject({ page: 1, pageCount: 2, total: 30 });
    expect(one.rows).toHaveLength(25);
    expect(two.rows).toHaveLength(5);
    const all = [...one.rows, ...two.rows];
    expect(new Set(all.map((r) => r.id)).size).toBe(30);
    const times = all.map((r) => r.checkedInAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it("falls back to page 1 and today for bad values", async () => {
    const id = await climber("Riley", "Martin");
    await checkIn(id, "2026-10-20T19:00:00Z");

    for (const page of ["9", "0", "abc"]) {
      expect((await getDeskDay({ date: DAY, page })).page).toBe(1);
    }
    const now = at("2026-10-20T19:30:00Z");
    for (const date of [undefined, "2026-02-30", "nope", "2026-10-21"]) {
      expect((await getDeskDay({ date }, now)).day).toBe(DAY);
    }
  });

  it("has one empty page on a day with no check-ins", async () => {
    expect(await getDeskDay({ date: "2026-10-01" })).toMatchObject({
      rows: [],
      total: 0,
      page: 1,
      pageCount: 1,
    });
  });

  it("calls out a first visit, and only the first", async () => {
    const regular = await climber("Avery", "Lee");
    const fresh = await climber("Mia", "Nguyen");
    await checkIn(regular, "2026-10-19T19:00:00Z");
    await checkIn(regular, "2026-10-20T19:00:00Z");
    await checkIn(fresh, "2026-10-20T20:00:00Z");
    await checkIn(fresh, "2026-10-21T01:00:00Z"); // back the same evening

    const day = await getDeskDay({ date: DAY });
    const messages = day.rows.map((r) => `${r.firstName}: ${r.message.text}`);
    expect(messages).toEqual(["Mia: Nothing to note", "Mia: First visit", "Avery: Nothing to note"]);
  });

  it("shows the pass that let them in, even after it ran out", async () => {
    const dayPass = await climber("Drew", "Park", { member: false });
    await db.pass.create({
      data: {
        gymId,
        climberId: dayPass,
        kind: "DAY",
        startsAt: at("2026-10-20T17:00:00Z"),
        expiresAt: at("2026-10-21T07:00:00Z"),
      },
    });
    await checkIn(dayPass, "2026-10-20T18:00:00Z");

    const punch = await climber("Leo", "Martin", { member: false });
    await db.pass.create({
      data: { gymId, climberId: punch, kind: "PUNCH", startsAt: at("2026-10-01T00:00:00Z"), visitsLeft: 0 },
    });
    await checkIn(punch, "2026-10-01T18:00:00Z");
    await checkIn(punch, "2026-10-20T19:00:00Z");

    const day = await getDeskDay({ date: DAY });
    const byName = new Map(day.rows.map((r) => [r.firstName, r]));
    // Drew's only visit, so the message is about that rather than the pass.
    expect(byName.get("Drew")).toMatchObject({ badge: "DAY_PASS", message: { text: "First visit" } });
    expect(byName.get("Leo")).toMatchObject({
      badge: "PUNCH_CARD",
      message: { text: "Last visit on the card", tone: "warning" },
    });
  });

  it("shows each climber's membership as it is now, not the pass they got in with", async () => {
    const active = await climber("Mia", "Active");
    const none = await climber("Nico", "Nopass", { member: false });
    const revoked = await climber("Rae", "Revoked", { member: false });
    const lapsed = await climber("Lou", "Lapsed", { member: false });
    const staff = await db.staff.create({ data: { gymId, authUserId: crypto.randomUUID(), name: "Clinton" } });
    const ended = new Date(Date.now() - 2 * DAY_MS);
    const pass = { gymId, kind: "MEMBERSHIP" as const, startsAt: at("2026-01-01T00:00:00Z"), expiresAt: ended };
    await db.pass.create({
      data: { ...pass, climberId: revoked, revokedAt: ended, revokeReason: "Couldn't pay", revokedById: staff.id },
    });
    await db.pass.create({ data: { ...pass, climberId: lapsed } });
    for (const id of [active, none, revoked, lapsed]) await checkIn(id, "2026-10-20T19:00:00Z");

    const day = await getDeskDay({ date: DAY });
    const byName = new Map(day.rows.map((r) => [r.firstName, r.membership]));
    expect(byName.get("Mia")).toMatchObject({ status: "ok", label: "Active", line: expect.stringMatching(/^Runs until /) });
    expect(byName.get("Nico")).toEqual({ status: "neutral", label: "No membership", line: null });
    expect(byName.get("Rae")).toMatchObject({ status: "bad", label: "Revoked", line: expect.stringMatching(/^Ended /) });
    expect(byName.get("Lou")).toMatchObject({ status: "bad", label: "Expired", line: expect.stringMatching(/^Ended /) });
  });

  it("shows the waiver as it is now", async () => {
    const id = await climber("Quinn", "Campbell");
    await db.waiver.updateMany({
      where: { climberId: id },
      // Runs out in three days.
      data: { signedAt: new Date(Date.now() - 365 * DAY_MS + 3 * DAY_MS) },
    });
    await checkIn(id, "2026-10-20T19:00:00Z");

    const [row] = (await getDeskDay({ date: DAY })).rows;
    expect(row.waiver.tone).toBe("warning");
    expect(row.waiver.text).toMatch(/^Expires /);
    expect(row.message.text).toMatch(/^Waiver expires /);
  });
});
