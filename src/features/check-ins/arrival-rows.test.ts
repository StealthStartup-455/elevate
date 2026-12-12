import { describe, expect, it } from "vitest";
import type { DeskScan } from "./actions";
import { arrivalRows } from "./arrival-rows";

const ready = {
  waiverStatus: "valid",
  membershipStatus: "active",
  hasDayPass: false,
  punchesLeft: 0,
} as const;

function scan(id: string, climberId: string, at: string, climber: Partial<DeskScan["climber"]> = {}): DeskScan {
  return {
    scanId: id,
    scannedAt: `2026-12-11T${at}:00.000Z`,
    climber: { ...ready, id: climberId, name: `Climber ${climberId}`, labels: [], ...climber },
  };
}

describe("arrivalRows (issue 221)", () => {
  it("makes a blocked row with each reason for a climber with no waiver", () => {
    const [row] = arrivalRows([scan("s1", "c1", "20:00", { waiverStatus: "missing" })]);
    expect(row).toMatchObject({ scanId: "s1", climberId: "c1", blocked: true, label: "Can't check in" });
    expect(row.reasons).toEqual(["No waiver signed"]);
    expect(row.nextStep).toMatch(/waiver/i);
  });

  it("is blocked with no usable pass", () => {
    const [row] = arrivalRows([scan("s1", "c1", "20:00", { membershipStatus: "expired" })]);
    expect(row.blocked).toBe(true);
    expect(row.reasons).toEqual(["Membership expired, and no day pass or punch card"]);
  });

  it("keeps the alternative-pass rules: a day pass or punch card covers no membership", () => {
    const rows = arrivalRows([
      scan("s1", "c1", "20:00", { membershipStatus: "none", hasDayPass: true }),
      scan("s2", "c2", "20:01", { membershipStatus: "expired", punchesLeft: 3 }),
    ]);
    expect(rows.map((r) => r.blocked)).toEqual([false, false]);
  });

  it("isn't red once the blocker is resolved, and says they're ready", () => {
    const [row] = arrivalRows([scan("s1", "c1", "20:00")]);
    expect(row).toMatchObject({ blocked: false, label: "Ready to check in", reasons: [], nextStep: null });
  });

  it("leaves out climbers who are checked in", () => {
    expect(arrivalRows([scan("s1", "c1", "20:00", { checkedInAt: "8:00 p.m.", checkedInByScan: true })])).toEqual([]);
  });

  it("shows one row per climber, from their newest scan, newest climber first", () => {
    const rows = arrivalRows([
      scan("old", "c1", "20:00", { waiverStatus: "missing" }),
      scan("other", "c2", "20:02", { waiverStatus: "expired" }),
      scan("new", "c1", "20:05", { waiverStatus: "missing" }),
    ]);
    expect(rows.map((r) => r.scanId)).toEqual(["new", "other"]);
    expect(rows.every((r) => r.blocked)).toBe(true);
  });
});
