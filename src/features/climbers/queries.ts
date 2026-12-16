import { ensureDemoDay } from "@/features/check-ins/demo-day";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { usernameFor } from "@/features/auth/mock-users";
import { getCurrentUser, getSessionClimberId } from "@/features/auth/queries";
import { getDemoClimberId } from "@/features/auth/session";
import { getStaffContext, isStaff, requireStaff } from "@/features/auth/staff";
import { db } from "@/lib/db";
import { getGymById } from "@/lib/gym";
import { membershipPlanName } from "./format";
import { formatPhone } from "./phone";
import { bestMatches } from "./search";
import { hasDayPass, isoDay, punchesLeft, summarizeMembership, summarizeWaiver } from "./status";
import type { Climber, MembershipStatus, PossibleDuplicate, WaiverStatus } from "./types";

// Reads for the climbers feature, from the Climber, Waiver and Pass tables.
// Every query is limited to the gym (see prisma/DATABASE.md, "Gym isolation").

export type Membership = {
  climberId: string;
  gymId: string;
  gymSlug: string;
  firstName: string;
  lastName: string;
  plan: string;
  /** A recurring plan, which renews; a one-off one just ends (#132). */
  recurring: boolean;
  status: MembershipStatus;
  // Calendar date, YYYY-MM-DD. The next renewal, or when it ended. Unset when
  // there is no membership yet.
  renewsOn?: string;
  waiverStatus: WaiverStatus;
  // Calendar date the waiver runs out (or ran out). Unset when never signed.
  waiverExpiresOn?: string;
  // The student ID the barcode holds, printed under it for manual entry at the desk (#38).
  studentId: string | null;
  /** A day pass covers today. */
  hasDayPass: boolean;
  /** Visits left on their punch cards. */
  punchesLeft: number;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The waivers and membership passes that decide the status.
// Every climber of the gym, or only `ids` when given.
function findRows(gymId: string, ids?: string[]) {
  return db.climber.findMany({
    where: { gymId, ...(ids ? { id: { in: ids } } : {}) },
    include: {
      waivers: {
        // All of them: a renewal's expiry depends on the one before (#198).
        orderBy: { signedAt: "desc" },
        select: { signedAt: true, version: true },
      },
      passes: {
        // Every membership: a renewal bought early has not started yet, and the
        // status comes from the one in effect today (see summarizeMembership).
        // DAY passes end at midnight and pile up daily, so only unexpired
        // ones are loaded. Punch cards only matter while they have visits.
        where: {
          OR: [
            { kind: "MEMBERSHIP" },
            { kind: "DAY", expiresAt: { gt: new Date() } },
            { kind: "PUNCH", visitsLeft: { gt: 0 } },
          ],
        },
        select: {
          kind: true,
          startsAt: true,
          expiresAt: true,
          pausedAt: true,
          visitsLeft: true,
          renews: true,
          saleLine: { select: { name: true } },
        },
      },
    },
  });
}

type Row = Awaited<ReturnType<typeof findRows>>[number];

function toClimber(
  row: Row,
  gym: { waiverVersion: string | null; timeZone: string; slug?: string },
  now: Date,
): Climber {
  const waiver = summarizeWaiver(row.waivers, gym.waiverVersion, now, gym.timeZone);
  const membership = summarizeMembership(
    row.passes
      .filter((p) => p.kind === "MEMBERSHIP")
      .map((p) => ({ ...p, plan: p.saleLine?.name ?? null })),
    now,
    gym.timeZone,
  );
  return {
    id: row.id,
    gymId: row.gymId,
    ...(gym.slug ? { gymSlug: gym.slug } : {}),
    firstName: row.firstName,
    lastName: row.lastName,
    phone: row.phone ? formatPhone(row.phone) : "",
    email: row.email ?? "",
    dateOfBirth: isoDay(row.dateOfBirth),
    studentId: row.studentId,
    username: usernameFor(row),
    waiverStatus: waiver.status,
    waiverExpiresOn: waiver.expiresOn,
    membershipStatus: membership.status,
    membershipRenewsOn: membership.renewsOn,
    membershipRecurring: membership.recurring,
    membershipPlan: membership.plan,
    hasDayPass: hasDayPass(row.passes.filter((p) => p.kind === "DAY"), now),
    punchesLeft: punchesLeft(row.passes.filter((p) => p.kind === "PUNCH"), now),
  };
}

/**
 * Whether this climber has chosen a gym, rather than still being a demo
 * sign-up on its way to Explore (#301).
 */
export async function hasJoinedGym(id: string): Promise<boolean> {
  const climber = await db.climber.findUnique({ where: { id }, select: { onboardingComplete: true } });
  return climber?.onboardingComplete ?? false;
}

/**
 * The signed-in climber's membership. Reads the session (features/auth);
 * with nobody signed in, the person is sent to the log in page, so /me is only
 * ever someone's own account.
 */
export async function getMyMembership(): Promise<Membership> {
  // Per-user data: render per request, never at build time.
  await connection();
  const id = await getSessionClimberId();
  // Staff with no climber of their own belong on the desk, not at log in.
  if (!id) redirect((await isStaff()) ? "/desk" : "/me/explore");
  const climber = await getClimber(id);
  // A session for a climber that no longer exists (for example after the
  // database was reseeded): back to log in.
  if (!climber) redirect("/");

  return {
    climberId: climber.id,
    gymId: climber.gymId,
    gymSlug: climber.gymSlug ?? "",
    firstName: climber.firstName,
    lastName: climber.lastName,
    // The product they bought (#132); a membership from before the POS has
    // no product, so it's named by whether it renews.
    plan: membershipPlanName(climber.membershipPlan, climber.membershipRecurring),
    status: climber.membershipStatus,
    renewsOn: climber.membershipRenewsOn,
    recurring: climber.membershipRecurring ?? false,
    waiverStatus: climber.waiverStatus,
    waiverExpiresOn: climber.waiverExpiresOn,
    studentId: climber.studentId,
    hasDayPass: climber.hasDayPass,
    punchesLeft: climber.punchesLeft,
  };
}

// Every climber, A to Z by last name. Staff only.
export async function listClimbers(): Promise<Climber[]> {
  await connection();
  await requireStaff();
  const staff = await getStaffContext();
  if (!staff) return [];
  const gym = await getGymById(staff.gymId);
  if (!gym) return [];
  const now = new Date();
  const rows = await findRows(gym.id);
  return rows
    .map((row) => toClimber(row, gym, now))
    .sort(
      (a, b) =>
        a.lastName.localeCompare(b.lastName) ||
        a.firstName.localeCompare(b.firstName),
    );
}

// No staff check here: /me reads the climber's own record through this. Desk
// callers check first.
export async function getClimber(id: string): Promise<Climber | null> {
  await connection();
  // Not a UUID: no such climber, and Postgres would reject the query.
  if (!UUID.test(id)) return null;
  const staff = await getStaffContext();
  let gymId = staff?.gymId ?? null;
  if (!gymId) {
    const user = await getCurrentUser();
    if (user?.climberIds.includes(id)) {
      gymId =
        (await db.climber.findUnique({ where: { id }, select: { gymId: true } }))?.gymId ?? null;
    } else if ((await getDemoClimberId()) === id) {
      gymId =
        (await db.climber.findUnique({ where: { id }, select: { gymId: true } }))?.gymId ?? null;
    }
  }
  if (!gymId) return null;
  const gym = await getGymById(gymId);
  if (!gym) return null;
  const [row] = await findRows(gym.id, [id]);
  return row ? toClimber(row, gym, new Date()) : null;
}

// The status of each of `ids` right now (waiver, membership, passes), by id,
// in one query. For lists like the desk's day of check-ins (check-ins/queries).
// No staff check: callers check first and pass the staff member's gym.
export async function getClimberStatuses(
  gym: { id: string; waiverVersion: string | null; timeZone: string },
  ids: string[],
  now: Date = new Date(),
): Promise<Map<string, Climber>> {
  if (ids.length === 0) return new Map();
  const rows = await findRows(gym.id, ids);
  return new Map(rows.map((row) => [row.id, toClimber(row, gym, now)]));
}

// What the busyness mock needs to show its check-ins as real climbers: the
// database climber (id for the link, live waiver status) by the mock's own id.
export type CheckInClimber = { id: string; waiverStatus: WaiverStatus };

// The climbers behind the desk's recent check-ins, by the keys the check-ins
// use: a database id (desk check-ins) or a seeded busyness climber's mock id
// (climber-12, kept as externalId). Only those climbers are loaded (#85).
export async function getCheckInClimbers(
  keys: string[],
): Promise<Map<string, CheckInClimber>> {
  await connection();
  await requireStaff();
  const map = new Map<string, CheckInClimber>();
  const unique = [...new Set(keys)];
  if (unique.length === 0) return map;
  const staff = await getStaffContext();
  if (!staff) return map;
  const gym = await getGymById(staff.gymId);
  if (!gym) return map;
  const now = new Date();
  const ids = unique.filter((key) => UUID.test(key));
  const externalIds = unique.filter((key) => !UUID.test(key));
  const rows = await db.climber.findMany({
    where: {
      gymId: gym.id,
      OR: [{ id: { in: ids } }, { externalId: { in: externalIds } }],
    },
    select: {
      id: true,
      externalId: true,
      waivers: { orderBy: { signedAt: "desc" }, select: { signedAt: true, version: true } },
    },
  });
  for (const row of rows) {
    const value = {
      id: row.id,
      waiverStatus: summarizeWaiver(row.waivers, gym.waiverVersion, now, gym.timeZone).status,
    };
    map.set(row.id, value);
    if (row.externalId) map.set(row.externalId, value);
  }
  return map;
}

// Manual check in search (#85): the best matches for `query`, with their
// waiver and membership. Matching runs on the server over names and phones
// only (one light query), then statuses load for the few matches, so the desk
// never sends the whole climber list to the browser. Staff only.
export async function searchClimbers(query: string, limit: number): Promise<Climber[]> {
  await requireStaff();
  const q = query.trim().slice(0, 100);
  if (q === "") return [];
  // The signed-in staff member's gym, never another gym's climbers (#34).
  const staff = await getStaffContext();
  if (!staff) return [];
  const gym = await getGymById(staff.gymId);
  if (!gym) return [];
  const people = await db.climber.findMany({
    where: { gymId: gym.id },
    select: { id: true, firstName: true, lastName: true, phone: true, studentId: true },
  });
  const matches = bestMatches(
    people.map((p) => ({
      id: p.id,
      name: `${p.firstName} ${p.lastName}`,
      phone: p.phone ? formatPhone(p.phone) : "",
      studentId: p.studentId,
    })),
    q,
    limit,
  );
  if (matches.length === 0) return [];
  const now = new Date();
  const byId = new Map(
    (await findRows(gym.id, matches.map((m) => m.id))).map((row) => [
      row.id,
      toClimber(row, gym, now),
    ]),
  );
  return matches.flatMap((m) => byId.get(m.id) ?? []);
}

// Visits saved in the CheckIn table inside the active window, newest first.
// Only front desk check-ins are saved so far (see checkInClimber).
// No staff check: the busyness count on /me reads this too.
export async function getSavedCheckIns(since: Date, until: Date = new Date(), expectedGymId?: string): Promise<
  {
    id: string;
    climberId: string;
    firstName: string;
    lastName: string;
    phone: string;
    timestamp: Date;
    waiverStatus: WaiverStatus;
  }[]
> {
  await connection();
  const staff = await getStaffContext();
  let gymId = staff?.gymId ?? null;
  if (!gymId) {
    const climberId = await getSessionClimberId();
    gymId = climberId
      ? (await db.climber.findUnique({ where: { id: climberId }, select: { gymId: true } }))?.gymId ?? null
      : null;
  }
  if (!gymId || (expectedGymId && gymId !== expectedGymId)) return [];
  const gym = await getGymById(gymId);
  if (!gym) return [];
  const now = until;
  await ensureDemoDay(gym, now);
  const rows = await db.checkIn.findMany({
    where: { gymId: gym.id, checkedInAt: { gt: since, lte: until } },
    orderBy: { checkedInAt: "desc" },
    include: {
      climber: {
        include: {
          waivers: {
            orderBy: { signedAt: "desc" },
            select: { signedAt: true, version: true },
          },
        },
      },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    climberId: r.climberId,
    firstName: r.climber.firstName,
    lastName: r.climber.lastName,
    phone: r.climber.phone ? formatPhone(r.climber.phone) : "",
    timestamp: r.checkedInAt,
    waiverStatus: summarizeWaiver(r.climber.waivers, gym.waiverVersion, now, gym.timeZone).status,
  }));
}

/**
 * Climbers in the gym who may be the person about to be added (#129), so
 * nobody creates a second record by accident. Names match ignoring case.
 * - "desk": the same phone, or the same name and birthday. A shared family
 *   phone matches too, which is why staff see who matched and can still add.
 * - "join": the same name and either the phone or the birthday. Stricter
 *   because /join is public: a phone number alone must not reveal that its
 *   owner climbs here.
 * `except` leaves out records that login already owns, and one climber (the
 * pending sign-up being completed), so a person's own records never warn
 * about each other (#234, joinGym).
 * No staff check: the callers (createClimberAtDesk, joinAsCustomer, joinGym)
 * decide what to show.
 */
export async function findPossibleDuplicates(
  gymId: string,
  person: { firstName: string; lastName: string; phone: string; dateOfBirth: Date },
  rule: "desk" | "join",
  except: { authUserId?: string; climberId?: string } = {},
): Promise<PossibleDuplicate[]> {
  const sameName = {
    firstName: { equals: person.firstName, mode: "insensitive" as const },
    lastName: { equals: person.lastName, mode: "insensitive" as const },
  };
  // No phone given (it is optional): never match on an empty one.
  const phone = person.phone ? [{ phone: person.phone }] : [];
  const notOwned = {
    AND: [
      ...(except.authUserId
        ? [{ OR: [{ authUserId: null }, { authUserId: { not: except.authUserId } }] }]
        : []),
      ...(except.climberId ? [{ id: { not: except.climberId } }] : []),
    ],
  };
  const where =
    rule === "desk"
      ? {
          gymId,
          ...notOwned,
          OR: [...phone, { ...sameName, dateOfBirth: person.dateOfBirth }],
        }
      : {
          gymId,
          ...notOwned,
          ...sameName,
          OR: [...phone, { dateOfBirth: person.dateOfBirth }],
        };
  const rows = await db.climber.findMany({
    where,
    select: { id: true, firstName: true, lastName: true, phone: true, dateOfBirth: true },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }, { id: "asc" }],
    take: 5,
  });
  return rows.map((r) => ({
    id: r.id,
    name: `${r.firstName} ${r.lastName}`,
    phone: r.phone ? formatPhone(r.phone) : "",
    dateOfBirth: isoDay(r.dateOfBirth),
  }));
}
