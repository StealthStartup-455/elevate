"use server";

import { isDemoMode } from "@/features/auth/demo-mode";
import { getSessionClimberId } from "@/features/auth/queries";
import { getStaffContext, requireStaff } from "@/features/auth/staff";
import { formatTime } from "@/features/analytics/components/format";
import { ACTIVE_WINDOW_MINUTES } from "@/features/analytics/config";
import { saveCheckIn } from "@/features/climbers/check-in";
import { getClimber, getClimberStatuses, getSavedCheckIns } from "@/features/climbers/queries";
import type { Climber } from "@/features/climbers/types";
import { getStaffCustomerDetails } from "@/features/climbers/profile-queries";
import type { StaffCustomerDetails } from "@/features/climbers/profile";
import { getClimberLabels, getLabelsForClimbers } from "@/features/labels/queries";
import type { LabelView } from "@/features/labels/types";
import { isPosEnabled } from "@/features/pos/queries";
import { getMembershipRevoke } from "@/features/pos/revoke";
import type { MembershipRevoke } from "@/features/pos/types";
import { getStaffWaiverPanel, type StaffWaiverPanel } from "@/features/waivers/queries";
import { ageOn } from "@/features/waivers/validate";
import { isStudentId, normalizeStudentId } from "@/features/climbers/student-id";
import { db } from "@/lib/db";
import { getGymById } from "@/lib/gym";
import { logEvent, logWarning } from "@/lib/log";
import { timed } from "@/lib/timing";
import type { MembershipStatus, WaiverStatus } from "@/features/climbers/types";
import { climberCheckIn, type ClimberCheckIn } from "./climber-result";
import { startOfGymDay } from "./day";
import { isDemoEmployeeCheckIn } from "./demo-examples";
import { finishScan, hasWaitingScan, SCAN_TTL_MS, saveScan, waitingScans } from "./scan-store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ScannedClimber = {
  id: string;
  name: string;
  waiverStatus: WaiverStatus;
  waiverExpiresOn?: string;
  membershipStatus: MembershipStatus;
  membershipRenewsOn?: string;
  membershipRecurring?: boolean;
  hasDayPass: boolean;
  punchesLeft: number;
  /**
   * "7:02 p.m." when they were already checked in within ACTIVE_WINDOW_MINUTES,
   * so another check-in would be refused (a repeat scan). Absent otherwise.
   */
  checkedInAt?: string;
  /**
   * That check-in was made by this scan (#273): they were ready, so the scan
   * checked them in. False for a repeat scan by someone already in.
   */
  checkedInByScan?: boolean;
  /** Their staff labels (#157), A to Z. Only ever sent to the desk. */
  labels: LabelView[];
};

async function getGymForClimberId(climberId: string): Promise<string | null> {
  const record = await db.climber.findUnique({
    where: { id: climberId },
    select: { gymId: true },
  });
  return record?.gymId ?? null;
}

// /me "Simulate scan" (#94): remembers that the signed-in climber just scanned, so the
// front desk can show them. The scan goes to the climber's own gym: that's the
// only desk that can show them. (A staff login that also climbs somewhere else
// used to send it to the gym they work at.) A real scanner will send the desk's
// gym instead (#38).
//
// In demo mode, a climber with nothing in the way (a valid waiver, and a
// membership, day pass or punch card, and not already in) is checked in right
// away (#273), with the same rules as the desk (saveCheckIn). Anyone else waits
// for staff, as before. The scan is kept either way, so every desk gets a toast
// saying who came in.
//
// Only in demo mode: every climber has Simulate scan on their phone, and
// nothing proves they're at the gym, so outside the demo a tap at home would
// check them in and use a punch (PR #277 review). Real gyms check in
// automatically from the desk camera (ManualCheckIn), and later from the
// desk's own scanner (#38).
//
// Returns what the phone should say (#224): checked in only once a check-in
// is saved; otherwise waiting for staff, or what's in the way.
export async function recordScan(): Promise<ClimberCheckIn> {
  // The signed-in climber (demo cookie or their own login), so no further
  // access check is needed.
  const climberId = await getSessionClimberId();
  if (!climberId) return { state: "signed_out" };
  const gymId = await getGymForClimberId(climberId);
  if (!gymId) return { state: "signed_out" };
  await saveScan(gymId, climberId);
  logEvent("scan_saved", { gymId, climberId });
  // Saved after the scan, so the desk can tell this check-in from an earlier
  // one (a repeat scan).
  if (isDemoMode()) await saveCheckIn(gymId, climberId, { method: "QR", finishScans: false });
  return climberCheckInFor(gymId, climberId);
}

// The climber's phone asks this every few seconds on the Check in tab (#224),
// so it hears what happened to a scan it didn't send itself: the desk camera
// reading the barcode on their screen, or staff checking them in or clearing
// the arrival. Only ever about the signed-in climber.
export async function myCheckIn(): Promise<ClimberCheckIn> {
  const climberId = await getSessionClimberId();
  if (!climberId) return { state: "signed_out" };
  const gymId = await getGymForClimberId(climberId);
  if (!gymId) return { state: "signed_out" };
  return climberCheckInFor(gymId, climberId);
}

async function climberCheckInFor(gymId: string, climberId: string): Promise<ClimberCheckIn> {
  const gym = await getGymById(gymId);
  if (!gym) return { state: "signed_out" };
  const now = new Date();
  const [scan, checkIn] = await Promise.all([
    // Their newest scan that hasn't expired, dealt with or not.
    db.qrScan.findFirst({
      where: { gymId, climberId, scannedAt: { gt: new Date(now.getTime() - SCAN_TTL_MS) } },
      orderBy: { scannedAt: "desc" },
      select: { id: true, scannedAt: true, takenAt: true },
    }),
    // A check-in that still counts: saveCheckIn refuses another for this long.
    db.checkIn.findFirst({
      where: { gymId, climberId, checkedInAt: { gt: new Date(now.getTime() - ACTIVE_WINDOW_MINUTES * 60_000) } },
      orderBy: { checkedInAt: "desc" },
      select: { checkedInAt: true },
    }),
  ]);
  // Their waiver and passes only matter for a scan that didn't check them in.
  const climber = scan && !checkIn ? (await getClimberStatuses(gym, [climberId], now)).get(climberId) : undefined;
  if (scan && !checkIn && !climber) return { state: "signed_out" };
  return climberCheckIn({
    scan: scan ?? undefined,
    checkIn: checkIn ? { at: checkIn.checkedInAt, label: formatTime(checkIn.checkedInAt, gym.timeZone) } : undefined,
    status: climber ?? { waiverStatus: "valid", membershipStatus: "active", hasDayPass: false, punchesLeft: 0 },
  });
}

export type BarcodeScan =
  | { ok: true }
  | { ok: false; reason: "not_barcode" | "not_found"; studentId: string };

// The desk camera read a barcode (#272). Same as "Simulate scan" after that:
// the climber's scan waits at the desk, which shows the arrival toast and
// Arrivals entry. Staff only, and only for climbers of the staff member's gym.
// A climber who already has a scan waiting isn't added again, since the camera
// reads the barcode again and again while held up.
//
// The climber is at the desk camera, so with nothing in the way they're
// checked in right away (#273), in any mode, with the desk's rules
// (saveCheckIn). The toast then says "Checked in at …". Anyone else waits for
// staff with a yellow toast. Tried on every read, not only a new scan: once
// staff sort out a waiver, holding the barcode up again checks them in.
export async function scanBarcode(text: string): Promise<BarcodeScan> {
  await requireStaff();
  const staff = await getStaffContext();
  const studentId = normalizeStudentId(String(text ?? ""));
  if (!staff || !isStudentId(studentId)) return { ok: false, reason: "not_barcode", studentId };
  const climber = await db.climber.findFirst({
    where: { gymId: staff.gymId, studentId },
    select: { id: true },
  });
  if (!climber) return { ok: false, reason: "not_found", studentId };
  if (!(await hasWaitingScan(staff.gymId, climber.id))) {
    await saveScan(staff.gymId, climber.id);
    logEvent("scan_saved", { gymId: staff.gymId, climberId: climber.id, source: "desk_camera" });
  }
  await saveCheckIn(staff.gymId, climber.id, { method: "QR", finishScans: false });
  return { ok: true };
}

// The desk's view of a waiting scan: which scan, and the climber behind it.
export type DeskScan = { scanId: string; scannedAt: string; climber: ScannedClimber };

// Every scan waiting at the staff member's gym, oldest first, for the desk's
// arrival toasts and Arrivals list (#225). Polled by every open desk page. It
// doesn't take the scans: every desk gets the same ones until staff check the
// climber in or clear the arrival (finishDeskScan), so a desk on another page,
// a reload or a second desk never loses an arrival (#127). Staff only.
export async function waitingDeskScans(): Promise<DeskScan[]> {
  // Polled every few seconds by every desk, so its total time matters (#84, #86).
  return timed("perf_action", { name: "waitingDeskScans" }, waitingDeskScansNow);
}

async function waitingDeskScansNow(): Promise<DeskScan[]> {
  await requireStaff();
  const staff = await getStaffContext();
  if (!staff) return [];
  const scans = await waitingScans(staff.gymId);
  if (scans.length === 0) return [];
  const now = new Date();
  const gym = await getGymById(staff.gymId);
  if (!gym) return [];
  const climberIds = scans.map((s) => s.climberId);
  const [climbers, recent, labels] = await Promise.all([
    // Every waiting climber in one query, not one per scan: this runs every
    // 2.5 seconds on every open desk.
    getClimberStatuses(gym, climberIds, now),
    // Who is already in: checkInClimber refuses them for this long, so a
    // repeat scan has nothing to do (#225).
    db.checkIn.findMany({
      where: {
        gymId: staff.gymId,
        climberId: { in: climberIds },
        checkedInAt: { gt: new Date(now.getTime() - ACTIVE_WINDOW_MINUTES * 60_000) },
      },
      orderBy: { checkedInAt: "desc" },
      select: { climberId: true, checkedInAt: true },
    }),
    // Every waiting climber's labels in one query too (#157).
    getLabelsForClimbers(gym.id, climberIds),
  ]);
  const latestCheckIn = new Map<string, Date>();
  for (const c of recent) if (!latestCheckIn.has(c.climberId)) latestCheckIn.set(c.climberId, c.checkedInAt);
  const result: DeskScan[] = [];
  for (const scan of scans) {
    const climber = climbers.get(scan.climberId);
    if (!climber) {
      // Nobody can deal with a scan for a climber the desk can't load, so
      // clear it rather than leave it waiting.
      logWarning("scan_climber_missing", { gymId: staff.gymId, climberId: scan.climberId });
      await finishScan(staff.gymId, scan.id);
      continue;
    }
    result.push({
      scanId: scan.id,
      scannedAt: scan.scannedAt.toISOString(),
      climber: {
        id: climber.id,
        name: `${climber.firstName} ${climber.lastName}`,
        waiverStatus: climber.waiverStatus,
        waiverExpiresOn: climber.waiverExpiresOn,
        membershipStatus: climber.membershipStatus,
        membershipRenewsOn: climber.membershipRenewsOn,
        membershipRecurring: climber.membershipRecurring,
        hasDayPass: climber.hasDayPass,
        punchesLeft: climber.punchesLeft,
        checkedInAt: checkedInAtLabel(latestCheckIn.get(climber.id), gym.timeZone),
        checkedInByScan: (latestCheckIn.get(climber.id)?.getTime() ?? 0) >= scan.scannedAt.getTime(),
        labels: labels.get(climber.id) ?? [],
      },
    });
  }
  return result;
}

function checkedInAtLabel(at: Date | undefined, timeZone: string): string | undefined {
  return at ? formatTime(at, timeZone) : undefined;
}

// Staff dealt with a scan: checked the person in, or cleared the arrival from
// the Arrivals list. Clears it (and any repeat taps by the same climber) from
// every desk. Staff only.
export async function finishDeskScan(
  scanId: string,
  outcome: "checked_in" | "closed",
): Promise<void> {
  await requireStaff();
  const staff = await getStaffContext();
  if (!staff || !UUID.test(String(scanId))) return;
  const scan = await finishScan(staff.gymId, scanId);
  if (!scan) return;
  // Time from the climber's tap to staff dealing with them: the number behind
  // any "faster check-in" claim.
  logEvent("scan_taken", {
    gymId: staff.gymId,
    climberId: scan.climberId,
    waitMs: Date.now() - scan.scannedAt.getTime(),
    outcome: outcome === "checked_in" ? "checked_in" : "closed",
  });
}

export type DeskClimberPanel = {
  climber: Climber;
  gymName: string;
  /** Whole years, from their date of birth. */
  age: number;
  waiver: StaffWaiverPanel;
  /** "12:21 p.m." on the gym's clock when they last checked in today; null if they haven't. */
  checkedInAt: string | null;
  /**
   * That check-in was in the last ACTIVE_WINDOW_MINUTES, so checkInClimber
   * would refuse another one. Later the same day they can check in again.
   */
  checkedInRecently: boolean;
  /** The gym sells passes in Elevate, so Sell pass has somewhere to go. */
  posEnabled: boolean;
  /** Came in on the demo's employee pass today: shown like the table, and nothing to sell. */
  employee: boolean;
  /**
   * Why staff revoked their membership (#241); null unless it ended that way.
   * Here and not on Climber, which the climber's own pages read too.
   */
  revoked: MembershipRevoke | null;
  /** Staff labels (#157), A to Z. Here and not on Climber, which /me reads too. */
  labels: LabelView[];
  customerDetails: StaffCustomerDetails | null;
};

// The climber panel on the Check-in page (#169). Reads only what the desk
// already reads elsewhere: the climber (getClimber, as the climber page),
// their waiver (getStaffWaiverPanel), today's check-ins (getSavedCheckIns) and
// whether the POS is on. Staff only, and only the staff member's own gym: a
// climber from another gym, or an id that isn't one, comes back null.
export async function getDeskClimberPanel(climberId: string): Promise<DeskClimberPanel | null> {
  await requireStaff();
  const staff = await getStaffContext();
  if (!staff || !UUID.test(climberId)) return null;
  const [climber, gym] = await Promise.all([getClimber(climberId), getGymById(staff.gymId)]);
  if (!climber || !gym) return null;
  const now = new Date();
  const [waiver, today, posEnabled, revoked, labels, customerDetails] = await Promise.all([
    getStaffWaiverPanel(climber.id),
    getSavedCheckIns(startOfGymDay(now, gym.timeZone)),
    isPosEnabled(),
    getMembershipRevoke(gym, climber),
    getClimberLabels(climber.id),
    getStaffCustomerDetails(climber.id),
  ]);
  // Newest first, so this is their latest check-in today.
  const latest = today.find((c) => c.climberId === climber.id);
  return {
    climber,
    gymName: gym.name,
    age: ageOn(climber.dateOfBirth, now),
    waiver,
    checkedInAt: latest ? formatTime(latest.timestamp, gym.timeZone) : null,
    checkedInRecently: !!latest && latest.timestamp.getTime() > now.getTime() - ACTIVE_WINDOW_MINUTES * 60_000,
    posEnabled,
    employee: !!latest && isDemoEmployeeCheckIn(latest.id),
    revoked,
    // Null only for a climber outside the gym, and getClimber already ruled that out.
    labels: labels ?? [],
    customerDetails,
  };
}
