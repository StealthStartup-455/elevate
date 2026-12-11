import type { LabelView } from "@/features/labels/types";
import type { DeskScan } from "./actions";
import { scanResult } from "./scan-toast";

// Scanned climbers who aren't checked in, as rows at the top of the desk's
// Check-in list (#221). A climber whose scan the desk can't check in (no
// waiver, no usable pass) gets a red row with the reason, so staff can find
// them in the list, not only in a toast that goes away. Once the blocker is
// sorted (waiver signed, pass bought) the row stays, no longer red, as "Ready
// to check in" until staff check them in or clear the arrival.
//
// These come from waiting scans (QrScan), never from CheckIn: a blocked
// arrival isn't a visit, so it doesn't count in "N check-ins today", busyness
// or use a punch. Eligibility is worked out again on every render, so a
// stale reason never stays on screen.

export type ArrivalRow = {
  scanId: string;
  climberId: string;
  name: string;
  /** ISO time of their newest waiting scan. */
  scannedAt: string;
  /** Something stops the check-in: the row is red. */
  blocked: boolean;
  /** "Can't check in" or "Ready to check in", for the status pill. */
  label: string;
  /** Each thing that stops them, in plain words. Empty when ready. */
  reasons: string[];
  /** What staff do next, or null when ready. */
  nextStep: string | null;
  labels: LabelView[];
};

export function arrivalRows(scans: DeskScan[]): ArrivalRow[] {
  // One row per climber, from their newest scan: someone who taps twice is
  // one arrival.
  const newest = new Map<string, DeskScan>();
  for (const scan of scans) {
    const seen = newest.get(scan.climber.id);
    if (!seen || scan.scannedAt > seen.scannedAt) newest.set(scan.climber.id, scan);
  }
  return [...newest.values()]
    // Checked in (by this scan or just before it): they're already a normal row.
    .filter((scan) => !scan.climber.checkedInAt)
    .sort((a, b) => b.scannedAt.localeCompare(a.scannedAt))
    .map((scan) => {
      const result = scanResult(scan.climber);
      return {
        scanId: scan.scanId,
        climberId: scan.climber.id,
        name: scan.climber.name,
        scannedAt: scan.scannedAt,
        blocked: !result.ready,
        label: result.ready ? "Ready to check in" : "Can't check in",
        reasons: result.reasons,
        nextStep: result.nextStep,
        labels: scan.climber.labels,
      };
    });
}
