import { describe, expect, it } from "vitest";
import { blockText, checkInBlocks, climberCheckIn, type CheckInBlock } from "./climber-result";
import type { ScanStatus } from "./scan-messages";

// The phone's answer about a scan (issue 224; lint reads the hash form as a color).
const ready: ScanStatus = { waiverStatus: "valid", membershipStatus: "active", hasDayPass: false, punchesLeft: 0 };
const at = (minute: number) => new Date(Date.UTC(2026, 11, 10, 20, minute));
const scan = (minute: number, takenAt: Date | null = null) => ({ id: "scan-1", scannedAt: at(minute), takenAt });

describe("checkInBlocks", () => {
  it("is empty for a member with a valid waiver", () => {
    expect(checkInBlocks(ready)).toEqual([]);
  });

  it("puts the waiver first, then the pass", () => {
    expect(checkInBlocks({ ...ready, waiverStatus: "missing", membershipStatus: "none" })).toEqual([
      "waiver_missing",
      "membership_none",
    ]);
  });

  it("accepts a day pass or a punch card instead of a membership", () => {
    for (const membershipStatus of ["none", "expired", "paused"] as const) {
      expect(checkInBlocks({ ...ready, membershipStatus, hasDayPass: true })).toEqual([]);
      expect(checkInBlocks({ ...ready, membershipStatus, punchesLeft: 1 })).toEqual([]);
      expect(checkInBlocks({ ...ready, membershipStatus })).toEqual([`membership_${membershipStatus}`]);
    }
  });
});

describe("climberCheckIn", () => {
  it("says nothing with no scan and no check-in", () => {
    expect(climberCheckIn({ status: ready })).toEqual({ state: "none" });
  });

  it("only says checked in when a check-in is saved", () => {
    expect(climberCheckIn({ scan: scan(0), status: ready })).toEqual({ state: "waiting", scanId: "scan-1" });
    expect(climberCheckIn({ scan: scan(0), checkIn: { at: at(0), label: "12:00 p.m." }, status: ready })).toEqual({
      state: "checked_in",
      at: "12:00 p.m.",
    });
  });

  it("says already in for a scan after the check-in", () => {
    expect(climberCheckIn({ scan: scan(5), checkIn: { at: at(1), label: "12:01 p.m." }, status: ready })).toEqual({
      state: "already_in",
      at: "12:01 p.m.",
      scanId: "scan-1",
    });
  });

  it("names what's in the way, worked out now so a fixed problem goes away", () => {
    const blocked = { ...ready, waiverStatus: "expired" as const };
    expect(climberCheckIn({ scan: scan(0), status: blocked })).toEqual({
      state: "blocked",
      scanId: "scan-1",
      reasons: ["waiver_expired"],
    });
    expect(climberCheckIn({ scan: scan(0), status: ready }).state).toBe("waiting");
  });

  it("says the desk closed a scan it didn't check in", () => {
    expect(climberCheckIn({ scan: scan(0, at(2)), status: ready })).toEqual({ state: "cleared", scanId: "scan-1" });
    // Even with something in the way: the desk no longer has the scan.
    expect(climberCheckIn({ scan: scan(0, at(2)), status: { ...ready, waiverStatus: "missing" } })).toEqual({
      state: "cleared",
      scanId: "scan-1",
    });
  });
});

describe("blockText", () => {
  const all: CheckInBlock[] = ["waiver_missing", "waiver_expired", "membership_none", "membership_expired", "membership_paused"];

  it("gives every block a reason and a next step", () => {
    for (const block of all) {
      for (const canBuy of [true, false]) {
        const text = blockText(block, canBuy);
        expect(text.reason.length).toBeGreaterThan(0);
        expect(text.next.length).toBeGreaterThan(0);
      }
    }
  });

  it("links to the waiver, and to buying only when the gym sells in the app", () => {
    expect(blockText("waiver_missing", false).link?.href).toBe("/me/waiver?next=/me/check-in");
    expect(blockText("membership_none", true).link?.href).toBe("/me/membership");
    expect(blockText("membership_none", false).link).toBeUndefined();
    expect(blockText("membership_none", false).next).toMatch(/front desk/);
  });
});
