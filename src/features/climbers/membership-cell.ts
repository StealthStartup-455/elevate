import type { Status } from "@/components/ui/StatusPill";
import { membershipDateLine } from "./format";
import type { MembershipStatus } from "./types";

// What the desk's Customers and Check-in tables show for a membership (#257):
// a status pill and, under it, the date ("Renews Dec 24", "Ended Nov 24").
// Same wording as the pill on the customer's own page.

export type MembershipCell = {
  status: Status;
  /** "Active", "Paused", "Expired", "Revoked" or "No membership". */
  label: string;
  /** "Renews Dec 24", "Runs until Dec 24" or "Ended Nov 24"; null when there is none to say. */
  line: string | null;
};

export const MEMBERSHIP_PILL: Record<MembershipStatus, { status: Status; label: string }> = {
  active: { status: "ok", label: "Active" },
  paused: { status: "warn", label: "Paused" },
  expired: { status: "bad", label: "Expired" },
  none: { status: "neutral", label: "No membership" },
};

/**
 * `revoked`: staff ended it early (#241), so it says "Revoked" instead of
 * "Expired". Only an ended membership can be revoked.
 */
export function membershipCell(
  status: MembershipStatus,
  endsOn: string | undefined,
  recurring: boolean | undefined,
  revoked = false,
): MembershipCell {
  const pill = revoked && status === "expired" ? { ...MEMBERSHIP_PILL.expired, label: "Revoked" } : MEMBERSHIP_PILL[status];
  return { ...pill, line: membershipDateLine(status, endsOn, recurring, false) };
}
