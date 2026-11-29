import { revalidatePath } from "next/cache";
import { ACTIVE_WINDOW_MINUTES } from "@/features/analytics/config";
import { finishScansForClimber } from "@/features/check-ins/scan-store";
import { recordCheckInAttempt } from "@/features/metrics/record";
import type { ParsedTiming } from "@/features/metrics/timing";
import { db } from "@/lib/db";
import { getGymById } from "@/lib/gym";
import { logEvent, logWarning } from "@/lib/log";
import { getClimberStatuses } from "./queries";

// Saving a check-in, shared by the desk (checkInClimber) and a climber's scan
// (recordScan, #273). Not a server action ("use server" would make it a public
// endpoint): every caller checks who is asking first and passes the gym.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SaveCheckInResult = { ok: true } | { ok: false; reason: string; message: string };

type Options = {
  /** FRONT_DESK when staff check them in, QR when their scan does (#273). */
  method: "FRONT_DESK" | "QR";
  /**
   * The desk's Check in timing for the metrics (#251). Left out for a scan:
   * nobody at the desk did anything, so it isn't a desk attempt.
   */
  timing?: ParsedTiming;
  /**
   * Clear their waiting scans, so they leave Arrivals on every desk (#225).
   * A scan that checks them in keeps its own scan waiting instead, so every
   * desk still gets a toast saying who just came in (#273).
   */
  finishScans: boolean;
};

export async function saveCheckIn(
  gymId: string,
  climberId: string,
  { method, timing, finishScans }: Options,
): Promise<SaveCheckInResult> {
  const attempt = timing ? { ...timing, gymId, climberId: UUID.test(climberId) ? climberId : null } : null;
  // TODO(auth): set staffId from the logged-in staff member.
  // Every refusal is logged with a reason code: which rule turns people away
  // (missing waiver, no membership, already in) is evidence for the pilot.
  const refuse = async (reason: string, message: string): Promise<SaveCheckInResult> => {
    logEvent("check_in_refused", { climberId, reason, method });
    if (attempt) await recordCheckInAttempt({ ...attempt, outcome: "REFUSED", reason, wasBlocked: true });
    return { ok: false, reason, message };
  };
  if (!UUID.test(climberId)) return refuse("invalid_id", "Climber not found.");

  const gym = await getGymById(gymId);
  // Only climbers of this gym come back, so staff can't check in someone
  // from another gym.
  const climber = gym ? (await getClimberStatuses(gym, [climberId])).get(climberId) : undefined;
  if (!climber) return refuse("not_found", "Climber not found.");
  if (climber.waiverStatus !== "valid") {
    return refuse(`waiver_${climber.waiverStatus}`, "Waiver is not valid. Sign a waiver first.");
  }
  // A membership or day pass comes first; a punch card is only used without.
  const usePunch = climber.membershipStatus !== "active" && !climber.hasDayPass;
  if (usePunch && climber.punchesLeft === 0) {
    return refuse(
      `membership_${climber.membershipStatus}`,
      "No active membership, day pass or punch card.",
    );
  }

  // The same visit isn't saved twice: busyness counts a climber for two hours.
  const recent = await db.checkIn.findFirst({
    where: {
      gymId,
      climberId,
      checkedInAt: { gt: new Date(Date.now() - ACTIVE_WINDOW_MINUTES * 60_000) },
    },
    select: { id: true },
  });
  if (recent) return refuse("already_checked_in", "Already checked in in the last 2 hours.");

  const now = new Date();
  const saved = await db.$transaction(async (tx) => {
    if (usePunch) {
      // The oldest card first. `gt: 0` stops two desks using the last punch.
      const card = await tx.pass.findFirst({
        where: {
          gymId,
          climberId,
          kind: "PUNCH",
          visitsLeft: { gt: 0 },
          startsAt: { lte: now },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: { startsAt: "asc" },
        select: { id: true },
      });
      if (!card) return false;
      const { count } = await tx.pass.updateMany({
        where: { id: card.id, visitsLeft: { gt: 0 } },
        data: { visitsLeft: { decrement: 1 } },
      });
      if (count === 0) return false;
    }
    await tx.checkIn.create({
      data: { gymId, climberId, method },
    });
    return true;
  });
  if (!saved) return refuse("no_punches_left", "No punches left on their card.");
  logEvent("check_in_saved", {
    gymId,
    climberId,
    method,
    pass: usePunch ? "punch" : "membership_or_day",
  });
  if (attempt) await recordCheckInAttempt({ ...attempt, outcome: "CHECKED_IN" });
  if (finishScans) {
    // However staff checked them in, their waiting scans are dealt with, so the
    // arrival leaves Arrivals on every desk (#225). Logged like Close (scan_taken).
    // The check-in is saved: a failure here must not report it as failed (a
    // retry would then say "Already checked in"). The scan just waits in
    // Arrivals until it expires or someone clears it.
    try {
      for (const scan of await finishScansForClimber(gymId, climberId, now)) {
        logEvent("scan_taken", {
          gymId,
          climberId,
          waitMs: now.getTime() - scan.scannedAt.getTime(),
          outcome: "checked_in",
        });
      }
    } catch (error) {
      logWarning("scan_finish_failed", {
        gymId,
        climberId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  revalidatePath("/desk");
  revalidatePath("/me", "layout");
  return { ok: true };
}
