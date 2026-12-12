import type { MembershipStatus, WaiverStatus } from "@/features/climbers/types";
import { needsPass, type ScanStatus } from "./scan-messages";

// What the climber's phone says about their latest scan or check-in (#224).
// The server works it out from what it saved (the scan, the check-in, the
// climber's waiver and passes), so the phone only ever shows success once a
// check-in is really saved, whoever scanned: Simulate scan, or the desk's
// camera reading the barcode on their phone.

/** Why they can't be checked in yet, by the same rules as saveCheckIn. */
export type CheckInBlock =
  | `waiver_${Exclude<WaiverStatus, "valid">}`
  | `membership_${Exclude<MembershipStatus, "active">}`;

export type ClimberCheckIn =
  /** No scan in the last few minutes and not checked in. Nothing to show. */
  | { state: "none" }
  /** The desk has the scan and nothing is in the way, but nobody has checked them in yet. */
  | { state: "waiting"; scanId: string }
  /** The scan reached the desk, but something stops the check-in. */
  | { state: "blocked"; scanId: string; reasons: CheckInBlock[] }
  /** Staff cleared the scan without checking them in. */
  | { state: "cleared"; scanId: string }
  /** A saved check-in: by this scan, by staff, or earlier with no scan since. */
  | { state: "checked_in"; at: string }
  /** They scanned again while still checked in, so nothing new was saved. */
  | { state: "already_in"; at: string; scanId: string }
  /** No climber behind the session (logged out, or the account is gone). */
  | { state: "signed_out" };

export type CheckInFacts = {
  /** Their newest scan that hasn't expired yet. */
  scan?: { id: string; scannedAt: Date; takenAt: Date | null };
  /** Their newest check-in that still counts (the last two hours), and its time on the gym's clock. */
  checkIn?: { at: Date; label: string };
  status: ScanStatus;
};

// Each thing in the way, waiver first (the desk deals with it first too). A
// day pass or punch card lets them in without a membership, so an inactive
// membership only counts when there's nothing else (#224).
export function checkInBlocks(s: ScanStatus): CheckInBlock[] {
  const list: CheckInBlock[] = [];
  if (s.waiverStatus !== "valid") list.push(`waiver_${s.waiverStatus}`);
  if (needsPass(s) && s.membershipStatus !== "active") list.push(`membership_${s.membershipStatus}`);
  return list;
}

export function climberCheckIn({ scan, checkIn, status }: CheckInFacts): ClimberCheckIn {
  if (checkIn) {
    // A scan after their check-in was a repeat: nothing new was saved.
    if (scan && scan.scannedAt.getTime() > checkIn.at.getTime()) {
      return { state: "already_in", at: checkIn.label, scanId: scan.id };
    }
    return { state: "checked_in", at: checkIn.label };
  }
  if (!scan) return { state: "none" };
  // Staff cleared it from Arrivals without checking them in: the desk no
  // longer has it, whatever was in the way.
  if (scan.takenAt) return { state: "cleared", scanId: scan.id };
  // Worked out now, not when they scanned: once they sign the waiver or buy a
  // pass, the old reason goes away by itself.
  const reasons = checkInBlocks(status);
  if (reasons.length) return { state: "blocked", scanId: scan.id, reasons };
  return { state: "waiting", scanId: scan.id };
}

export type BlockText = {
  /** What's wrong, in words that don't blame them. */
  reason: string;
  /** What to do about it. */
  next: string;
  /** Where they can sort it out on their phone, when they can. */
  link?: { href: string; label: string };
};

// One place for the words, so the phone and its tests agree. The desk's
// version of the same reasons is in scan-toast.ts.
export function blockText(block: CheckInBlock, canBuyInApp: boolean): BlockText {
  const buy = canBuyInApp ? { href: "/me/membership", label: "Get a pass" } : undefined;
  switch (block) {
    case "waiver_missing":
      return {
        reason: "You haven't signed a waiver yet.",
        next: "Sign it on your phone, or ask the front desk to help.",
        link: { href: "/me/waiver?next=/me/check-in", label: "Sign the waiver" },
      };
    case "waiver_expired":
      return {
        reason: "Your waiver has expired.",
        next: "Sign a new one on your phone, or ask the front desk to help.",
        link: { href: "/me/waiver?next=/me/check-in", label: "Sign the waiver again" },
      };
    case "membership_none":
      return {
        reason: "You don't have a membership, day pass or punch card.",
        next: canBuyInApp ? "Get a pass in the app, or ask the front desk." : "Ask the front desk for a day pass or membership.",
        link: buy,
      };
    case "membership_expired":
      return {
        reason: "Your membership has ended, and you have no day pass or punches left.",
        next: canBuyInApp ? "Renew or get a day pass in the app, or ask the front desk." : "Ask the front desk to renew it or sell you a day pass.",
        link: buy,
      };
    case "membership_paused":
      return {
        reason: "Your membership is paused, and you have no day pass or punches left.",
        next: "Ask the front desk to restart it, or get a day pass.",
        link: buy,
      };
  }
}
