import { isoDayIn } from "@/features/climbers/status";
import type { MembershipStatus } from "@/features/climbers/types";
import { db } from "@/lib/db";
import type { MembershipRevoke } from "./types";

/**
 * Why the climber's membership was revoked (#241), for the desk: the Check-in
 * climber panel, the POS climber card and their page under Customers. Null
 * unless it has ended that way: a membership bought since makes it active,
 * and the old revoke no longer applies. Callers check for staff; the reason
 * is never shown to the climber.
 */
export async function getMembershipRevoke(
  gym: { id: string; timeZone: string },
  climber: { id: string; membershipStatus: MembershipStatus },
): Promise<MembershipRevoke | null> {
  if (climber.membershipStatus !== "expired") return null;
  const pass = await db.pass.findFirst({
    where: { gymId: gym.id, climberId: climber.id, kind: "MEMBERSHIP", revokedAt: { not: null } },
    orderBy: { revokedAt: "desc" },
    select: { revokedAt: true, revokeReason: true, revokedBy: { select: { name: true } } },
  });
  if (!pass?.revokedAt || !pass.revokeReason) return null;
  return {
    on: isoDayIn(pass.revokedAt, gym.timeZone),
    reason: pass.revokeReason,
    by: pass.revokedBy?.name ?? null,
  };
}

/**
 * Which of these climbers' ended memberships were revoked by staff (#257), for
 * the desk's tables: one query, however many climbers. Pass only climbers
 * whose membership is expired, as getMembershipRevoke does. Staff only.
 */
export async function getRevokedClimberIds(gymId: string, climberIds: string[]): Promise<Set<string>> {
  if (climberIds.length === 0) return new Set();
  const passes = await db.pass.findMany({
    where: {
      gymId,
      climberId: { in: climberIds },
      kind: "MEMBERSHIP",
      revokedAt: { not: null },
      revokeReason: { not: null },
    },
    select: { climberId: true },
    distinct: ["climberId"],
  });
  return new Set(passes.map((p) => p.climberId));
}
