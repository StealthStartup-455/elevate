// Needs a Postgres database with the migrations applied (DATABASE_URL).
// Run with `npm run test:db`; CI runs it against its own database.
// The Check-in page's climber panel (#169): getDeskClimberPanel is staff only,
// shows only the staff member's gym, and says when they last checked in.
import "dotenv/config";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_CHECK_IN_PREFIX } from "@/features/analytics/mock-data";
import { db } from "@/lib/db";
import { randomStudentId } from "@/features/climbers/student-id";

const SLUG = "test-desk-panel";
const OTHER_SLUG = "test-desk-panel-other";
const auth = vi.hoisted(() => ({ staff: true, gymId: "", climberId: null as string | null, demo: true }));

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/features/auth/staff", () => ({
  isStaff: async () => auth.staff,
  getStaffContext: async () => (auth.staff ? { id: null, gymId: auth.gymId, role: "DESK" } : null),
  requireStaff: async () => {
    if (!auth.staff) throw new Error("redirect /login");
  },
}));
vi.mock("@/features/auth/queries", () => ({
  getCurrentUser: async () => null,
  getSessionClimberId: async () => auth.climberId,
}));
vi.mock("@/features/auth/session", () => ({ getDemoClimberId: async () => null }));
vi.mock("@/features/auth/demo-mode", () => ({ isDemoMode: () => auth.demo }));
// Uncached here, so each test sees the gym it just set up.
vi.mock("@/lib/gym", () => ({
  getGymById: async (id: string) => db.gym.findUnique({ where: { id } }),
  getGym: async () => db.gym.findUniqueOrThrow({ where: { slug: SLUG } }),
}));

const { finishDeskScan, getDeskClimberPanel, myCheckIn, recordScan, scanBarcode, waitingDeskScans } = await import("./actions");
const { saveScan } = await import("./scan-store");

// 2 p.m. in Los Angeles (UTC-8). Not Vancouver: tzdata 2026b keeps BC on
// UTC-7 all year from November 2026, while older Node versions still switch
// it to UTC-8.
const NOW = new Date("2026-11-04T22:00:00Z");
const MINUTE = 60_000;

let gymId = "";
let otherGymId = "";

beforeAll(async () => {
  await cleanUp();
  gymId = (await db.gym.create({ data: { name: "Panel test gym", slug: SLUG, timeZone: "America/Los_Angeles" } })).id;
  otherGymId = (await db.gym.create({ data: { name: "Other panel gym", slug: OTHER_SLUG } })).id;
});

beforeEach(async () => {
  auth.staff = true;
  auth.gymId = gymId;
  auth.climberId = null;
  auth.demo = true;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  for (const id of [gymId, otherGymId]) await clearGym(id);
});

afterEach(() => {
  vi.useRealTimers();
});

afterAll(async () => {
  await cleanUp();
  await db.$disconnect();
});

async function clearGym(id: string) {
  const where = { where: { gymId: id } };
  await db.checkIn.deleteMany(where);
  await db.checkInAttempt.deleteMany(where);
  await db.pass.deleteMany(where);
  await db.waiver.deleteMany(where);
  // Scans and labels point at climbers, so they go first.
  await db.qrScan.deleteMany(where);
  await db.climberLabel.deleteMany(where);
  await db.gymLabel.deleteMany(where);
  await db.climber.deleteMany(where);
  await db.staff.deleteMany(where);
}

/** Puts a label on a climber. */
async function label(climberId: string, name: string, gym = gymId) {
  const { id } = await db.gymLabel.create({ data: { gymId: gym, name, key: name.toLowerCase() } });
  await db.climberLabel.create({ data: { gymId: gym, climberId, labelId: id } });
}

async function cleanUp() {
  for (const slug of [SLUG, OTHER_SLUG]) {
    const gym = await db.gym.findUnique({ where: { slug } });
    if (!gym) continue;
    await clearGym(gym.id);
    await db.gym.delete({ where: { id: gym.id } });
  }
}

// A member with a waiver signed a month ago, born Jun 14, 1997.
async function member(gym = gymId): Promise<string> {
  const { id } = await db.climber.create({
    data: { studentId: randomStudentId(), gymId: gym, firstName: "Alex", lastName: "Nguyen", dateOfBirth: new Date("1997-06-14T00:00:00Z") },
  });
  await db.waiver.create({
    data: { gymId: gym, climberId: id, version: "v1", signedByName: "Alex Nguyen", signedAt: new Date(NOW.getTime() - 30 * 1440 * MINUTE) },
  });
  await db.pass.create({
    data: {
      gymId: gym,
      climberId: id,
      kind: "MEMBERSHIP",
      startsAt: new Date("2026-01-01T00:00:00Z"),
      expiresAt: new Date(NOW.getTime() + 60 * 1440 * MINUTE),
    },
  });
  return id;
}

function checkIn(climberId: string, minutesAgo: number, id?: string) {
  return db.checkIn.create({
    data: { id, gymId, climberId, method: "FRONT_DESK", checkedInAt: new Date(NOW.getTime() - minutesAgo * MINUTE) },
  });
}

describe("getDeskClimberPanel", () => {
  it("refuses anyone who isn't staff", async () => {
    const id = await member();
    auth.staff = false;
    await expect(getDeskClimberPanel(id)).rejects.toThrow("redirect /login");
  });

  it("shows nothing for an id that isn't a climber, or another gym's climber", async () => {
    expect(await getDeskClimberPanel("not-an-id")).toBeNull();
    expect(await getDeskClimberPanel("00000000-0000-4000-8000-000000000000")).toBeNull();
    const elsewhere = await member(otherGymId);
    expect(await getDeskClimberPanel(elsewhere)).toBeNull();
  });

  it("shows the climber as the database has them", async () => {
    const id = await member();
    const panel = await getDeskClimberPanel(id);
    expect(panel).toMatchObject({
      climber: { id, firstName: "Alex", lastName: "Nguyen", waiverStatus: "valid", membershipStatus: "active" },
      gymName: "Panel test gym",
      age: 29,
      waiver: { status: "valid" },
      checkedInAt: null,
      checkedInRecently: false,
      employee: false,
    });
  });

  it("says when they checked in, and whether checking in again is allowed yet", async () => {
    const id = await member();
    // Yesterday doesn't count as today.
    await checkIn(id, 20 * 60);
    expect(await getDeskClimberPanel(id)).toMatchObject({ checkedInAt: null, checkedInRecently: false });

    // Earlier today, more than two hours ago: shown, and they can come back in.
    await checkIn(id, 3 * 60);
    expect(await getDeskClimberPanel(id)).toMatchObject({ checkedInAt: "11:00 a.m.", checkedInRecently: false });

    // Within the two hours checkInClimber refuses a second check-in.
    await checkIn(id, 30);
    expect(await getDeskClimberPanel(id)).toMatchObject({ checkedInAt: "1:30 p.m.", checkedInRecently: true });
  });

  it("marks the demo's employee visit, the same as the table", async () => {
    const id = await member();
    await checkIn(id, 10, `${DEMO_CHECK_IN_PREFIX}${gymId}:2026-11-04:example:employee`);
    expect(await getDeskClimberPanel(id)).toMatchObject({ employee: true });
  });

  it("says why a revoked membership ended, and who revoked it", async () => {
    const id = await member();
    expect(await getDeskClimberPanel(id)).toMatchObject({ revoked: null });

    // Revoked at 03:00 UTC Nov 4: still Nov 3 on the gym's clock.
    const revokedAt = new Date("2026-11-04T03:00:00Z");
    const staff = await db.staff.create({ data: { gymId, authUserId: crypto.randomUUID(), name: "Clinton" } });
    await db.pass.updateMany({
      where: { climberId: id },
      data: { expiresAt: revokedAt, revokedAt, revokeReason: "Couldn't pay", revokedById: staff.id },
    });
    expect(await getDeskClimberPanel(id)).toMatchObject({
      revoked: { on: "2026-11-03", reason: "Couldn't pay", by: "Clinton" },
    });

    // A membership bought since makes them active again, so the old revoke is no longer shown.
    await db.pass.create({
      data: { gymId, climberId: id, kind: "MEMBERSHIP", startsAt: new Date(NOW.getTime() - MINUTE), expiresAt: new Date(NOW.getTime() + 30 * 1440 * MINUTE) },
    });
    expect(await getDeskClimberPanel(id)).toMatchObject({ revoked: null });
  });

  // Labels (#157). The issue number stays out of test names: lint reads "#157" in a string as a color.
  it("shows their staff labels, beside the climber rather than on it", async () => {
    const id = await member();
    await label(id, "Must retest belay");
    await label(id, "Ask for ID");
    const panel = await getDeskClimberPanel(id);
    expect(panel?.labels.map((l) => l.name)).toEqual(["Ask for ID", "Must retest belay"]);
    // Climber is shared with /me, which must never get labels.
    expect(panel?.climber).not.toHaveProperty("labels");
  });
});

describe("waitingDeskScans", () => {
  // Labels on arrivals (#157).
  it("sends each waiting climber's labels with their arrival, only this gym's", async () => {
    const labelled = await member();
    const plain = await member();
    const elsewhere = await member(otherGymId);
    await label(labelled, "Ask for ID");
    await label(elsewhere, "Banned", otherGymId);
    await saveScan(gymId, labelled);
    await saveScan(gymId, plain);
    await saveScan(otherGymId, elsewhere);

    // By climber, not position: the clock is frozen, so both scans share a time.
    const scans = await waitingDeskScans();
    const byClimber = Object.fromEntries(scans.map((s) => [s.climber.id, s.climber.labels.map((l) => l.name)]));
    expect(byClimber).toEqual({ [labelled]: ["Ask for ID"], [plain]: [] });
  });

  it("refuses anyone who isn't staff", async () => {
    auth.staff = false;
    await expect(waitingDeskScans()).rejects.toThrow("redirect /login");
  });
});

describe("scanBarcode (the desk camera)", () => {
  async function studentIdOf(climberId: string) {
    return (await db.climber.findUniqueOrThrow({ where: { id: climberId }, select: { studentId: true } })).studentId!;
  }

  it("puts the climber's scan where the desk shows it, like Simulate scan", async () => {
    const climber = await member();
    expect(await scanBarcode(await studentIdOf(climber))).toEqual({ ok: true });
    const scans = await waitingDeskScans();
    expect(scans.map((s) => s.climber.id)).toEqual([climber]);
  });

  it("checks in a ready climber at the camera, in any mode, and says so on the arrival", async () => {
    const climber = await member();
    auth.demo = false;
    expect(await scanBarcode(await studentIdOf(climber))).toEqual({ ok: true });
    expect((await db.checkIn.findMany({ where: { climberId: climber } })).map((v) => v.method)).toEqual(["QR"]);
    const [arrival] = await waitingDeskScans();
    expect(arrival?.climber).toMatchObject({ id: climber, checkedInByScan: true });
    // Held up again: still one visit.
    await scanBarcode(await studentIdOf(climber));
    expect(await db.checkIn.count({ where: { climberId: climber } })).toBe(1);
  });

  it("leaves a climber without a waiver for staff, then checks them in once it's sorted", async () => {
    const climber = await member();
    const waiver = await db.waiver.findFirstOrThrow({ where: { climberId: climber } });
    await db.waiver.delete({ where: { id: waiver.id } });
    await scanBarcode(await studentIdOf(climber));
    expect(await db.checkIn.count({ where: { climberId: climber } })).toBe(0);
    const [waiting] = await waitingDeskScans();
    expect(waiting?.climber).toMatchObject({ waiverStatus: "missing" });

    await db.waiver.create({ data: { ...waiver, id: undefined } });
    await scanBarcode(await studentIdOf(climber));
    expect(await db.checkIn.count({ where: { climberId: climber } })).toBe(1);
  });

  it("reads a lower case or spaced V number, and adds only one waiting scan", async () => {
    const climber = await member();
    const id = await studentIdOf(climber);
    expect((await scanBarcode(id.toLowerCase())).ok).toBe(true);
    expect((await scanBarcode(` ${id} `)).ok).toBe(true);
    expect(await db.qrScan.count({ where: { gymId, climberId: climber } })).toBe(1);
  });

  it("adds another scan once the first one was dealt with", async () => {
    const climber = await member();
    const id = await studentIdOf(climber);
    await scanBarcode(id);
    await db.qrScan.updateMany({ where: { gymId, climberId: climber }, data: { takenAt: new Date() } });
    await scanBarcode(id);
    expect(await db.qrScan.count({ where: { gymId, climberId: climber } })).toBe(2);
  });

  it("says when it isn't a student ID barcode, or nobody here has it", async () => {
    expect(await scanBarcode("https://example.com/qr")).toMatchObject({ ok: false, reason: "not_barcode" });
    expect(await scanBarcode("")).toMatchObject({ ok: false, reason: "not_barcode" });
    expect(await scanBarcode("V99999999")).toEqual({ ok: false, reason: "not_found", studentId: "V99999999" });
    expect(await db.qrScan.count({ where: { gymId } })).toBe(0);
  });

  it("doesn't scan another gym's climber", async () => {
    const elsewhere = await member(otherGymId);
    expect(await scanBarcode(await studentIdOf(elsewhere))).toMatchObject({ ok: false, reason: "not_found" });
    expect(await db.qrScan.count({ where: { gymId: otherGymId } })).toBe(0);
  });

  it("refuses anyone who isn't staff", async () => {
    auth.staff = false;
    await expect(scanBarcode("V00946178")).rejects.toThrow("redirect /login");
  });
});

// A scan checks in a climber with nothing in the way (#273). The issue number
// stays out of test names (lint reads "#273" in a string as a color).
describe("recordScan in demo mode", () => {
  it("checks in a ready climber, and keeps the scan so every desk hears who came in", async () => {
    const id = await member();
    auth.climberId = id;
    expect(await recordScan()).toEqual({ state: "checked_in", at: "2:00 p.m." });

    const visits = await db.checkIn.findMany({ where: { climberId: id } });
    expect(visits.map((v) => v.method)).toEqual(["QR"]);
    // Nobody at the desk did anything, so it isn't a desk attempt in the metrics.
    expect(await db.checkInAttempt.count({ where: { gymId } })).toBe(0);

    const [arrival] = await waitingDeskScans();
    expect(arrival?.climber).toMatchObject({ id, checkedInByScan: true });
    expect(arrival?.climber.checkedInAt).toBeDefined();
  });

  it("leaves a climber without a waiver for the desk, as before", async () => {
    const id = await member();
    await db.waiver.deleteMany({ where: { climberId: id } });
    auth.climberId = id;
    expect(await recordScan()).toMatchObject({ state: "blocked", reasons: ["waiver_missing"] });
    expect(await db.checkIn.count({ where: { climberId: id } })).toBe(0);

    const [arrival] = await waitingDeskScans();
    expect(arrival?.climber).toMatchObject({ id, waiverStatus: "missing", checkedInByScan: false });
    expect(arrival?.climber.checkedInAt).toBeUndefined();
  });

  it("doesn't check in twice: a repeat scan says they're already in", async () => {
    const id = await member();
    await checkIn(id, 30);
    auth.climberId = id;
    expect(await recordScan()).toMatchObject({ state: "already_in", at: "1:30 p.m." });
    expect(await db.checkIn.count({ where: { climberId: id } })).toBe(1);

    const [arrival] = await waitingDeskScans();
    expect(arrival?.climber).toMatchObject({ id, checkedInAt: "1:30 p.m.", checkedInByScan: false });
  });

  it("uses a punch when that's all they have", async () => {
    const id = await member();
    await db.pass.deleteMany({ where: { climberId: id } });
    await db.pass.create({
      data: { gymId, climberId: id, kind: "PUNCH", visitsLeft: 2, startsAt: new Date(NOW.getTime() - 1440 * MINUTE) },
    });
    auth.climberId = id;
    expect(await recordScan()).toMatchObject({ state: "checked_in" });
    expect((await db.pass.findFirstOrThrow({ where: { climberId: id } })).visitsLeft).toBe(1);
  });

  it("only checks in from the phone in demo mode: outside it, nothing proves they're at the gym", async () => {
    const id = await member();
    auth.climberId = id;
    auth.demo = false;
    expect(await recordScan()).toMatchObject({ state: "waiting" });
    expect(await db.checkIn.count({ where: { climberId: id } })).toBe(0);
    // The desk still gets the arrival, ready for staff to check in.
    const [arrival] = await waitingDeskScans();
    expect(arrival?.climber).toMatchObject({ id, checkedInByScan: false });
    expect(arrival?.climber.checkedInAt).toBeUndefined();
  });

  it("does nothing without a signed-in climber", async () => {
    expect(await recordScan()).toEqual({ state: "signed_out" });
  });
});

// What the climber's phone says about their latest scan (#224): success only
// once a check-in is saved, what's in the way otherwise, and the desk camera's
// scans too. The issue number stays out of test names (lint reads "#224" as a color).
describe("myCheckIn", () => {
  it("says nothing without a scan or a check-in", async () => {
    auth.climberId = await member();
    expect(await myCheckIn()).toEqual({ state: "none" });
  });

  it("says signed out without a signed-in climber", async () => {
    expect(await myCheckIn()).toEqual({ state: "signed_out" });
  });

  it("follows a desk camera scan: blocked, then waiting once the waiver is signed, then checked in", async () => {
    const id = await member();
    await db.waiver.deleteMany({ where: { climberId: id } });
    const { studentId } = await db.climber.findUniqueOrThrow({ where: { id } });
    expect(await scanBarcode(studentId!)).toEqual({ ok: true });
    auth.climberId = id;
    expect(await myCheckIn()).toMatchObject({ state: "blocked", reasons: ["waiver_missing"] });
    expect(await db.checkIn.count({ where: { climberId: id } })).toBe(0);

    // They sign it: the old reason goes, but they're not in until someone checks them in.
    await db.waiver.create({
      data: { gymId, climberId: id, version: "v1", signedByName: "Alex Nguyen", signedAt: NOW },
    });
    expect(await myCheckIn()).toMatchObject({ state: "waiting" });

    // Holding the code up again checks them in.
    expect(await scanBarcode(studentId!)).toEqual({ ok: true });
    expect(await myCheckIn()).toMatchObject({ state: "checked_in" });
  });

  it("doesn't use a punch on a blocked scan", async () => {
    const id = await member();
    await db.pass.deleteMany({ where: { climberId: id } });
    await db.waiver.deleteMany({ where: { climberId: id } });
    await db.pass.create({
      data: { gymId, climberId: id, kind: "PUNCH", visitsLeft: 2, startsAt: new Date(NOW.getTime() - 1440 * MINUTE) },
    });
    auth.climberId = id;
    expect(await recordScan()).toMatchObject({ state: "blocked", reasons: ["waiver_missing"] });
    expect((await db.pass.findFirstOrThrow({ where: { climberId: id } })).visitsLeft).toBe(2);
    expect(await db.checkIn.count({ where: { climberId: id } })).toBe(0);
  });

  it("accepts a day pass when the membership has ended", async () => {
    const id = await member();
    await db.pass.updateMany({
      where: { climberId: id, kind: "MEMBERSHIP" },
      data: { expiresAt: new Date(NOW.getTime() - 1440 * MINUTE) },
    });
    await db.pass.create({
      data: { gymId, climberId: id, kind: "DAY", startsAt: new Date(NOW.getTime() - 60 * MINUTE), expiresAt: new Date(NOW.getTime() + 600 * MINUTE) },
    });
    auth.climberId = id;
    expect(await recordScan()).toMatchObject({ state: "checked_in" });
  });

  it("names an ended membership when there's nothing else", async () => {
    const id = await member();
    await db.pass.updateMany({
      where: { climberId: id, kind: "MEMBERSHIP" },
      data: { expiresAt: new Date(NOW.getTime() - 1440 * MINUTE) },
    });
    auth.climberId = id;
    expect(await recordScan()).toMatchObject({ state: "blocked", reasons: ["membership_expired"] });
  });

  it("says when staff cleared the scan without checking them in", async () => {
    const id = await member();
    auth.climberId = id;
    auth.demo = false;
    expect(await recordScan()).toMatchObject({ state: "waiting" });
    const scan = await db.qrScan.findFirstOrThrow({ where: { climberId: id } });
    await finishDeskScan(scan.id, "closed");
    expect(await myCheckIn()).toEqual({ state: "cleared", scanId: scan.id });
  });

  it("a retry after a dropped connection doesn't check them in twice", async () => {
    const id = await member();
    auth.climberId = id;
    expect(await recordScan()).toMatchObject({ state: "checked_in" });
    vi.setSystemTime(new Date(NOW.getTime() + MINUTE));
    expect(await recordScan()).toMatchObject({ state: "already_in", at: "2:00 p.m." });
    expect(await db.checkIn.count({ where: { climberId: id } })).toBe(1);
  });
});
