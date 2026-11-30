import { describe, expect, it } from "vitest";
import { initials, newArrivals, scanResult } from "./scan-toast";

const ok = {
  waiverStatus: "valid",
  membershipStatus: "active",
  hasDayPass: false,
  punchesLeft: 0,
} as const;

describe("scanResult", () => {
  it("is ready with a valid waiver and an active membership", () => {
    const r = scanResult(ok);
    expect(r.ready).toBe(true);
    expect(r.label).toBe("Ready to check in");
    expect(r.label).not.toMatch(/checked in/i);
    expect(r.reasons).toEqual([]);
    expect(r.nextStep).toBeNull();
  });

  it("is ready on a day pass or punch card without a membership", () => {
    expect(scanResult({ ...ok, membershipStatus: "none", hasDayPass: true }).ready).toBe(true);
    expect(scanResult({ ...ok, membershipStatus: "expired", punchesLeft: 2 }).ready).toBe(true);
  });

  it("names a missing or expired waiver", () => {
    expect(scanResult({ ...ok, waiverStatus: "missing" }).reasons).toEqual(["No waiver signed"]);
    const expired = scanResult({ ...ok, waiverStatus: "expired" });
    expect(expired.ready).toBe(false);
    expect(expired.reasons).toEqual(["Waiver expired"]);
    expect(expired.nextStep).toBe("Next: sign a new waiver with them.");
  });

  it("names missing access and both problems together", () => {
    const r = scanResult({ ...ok, waiverStatus: "missing", membershipStatus: "paused" });
    expect(r.label).toBe("Can't check in yet");
    expect(r.reasons).toEqual(["No waiver signed", "Membership paused, and no day pass or punch card"]);
    expect(r.nextStep).toBe("Next: sign the waiver with them, then give a day pass.");
  });
});

describe("scanResult for a repeat scan", () => {
  it("says they're already in, with nothing to fix, whatever else is true", () => {
    const r = scanResult({ ...ok, waiverStatus: "expired", checkedInAt: "7:02 p.m." });
    expect(r.alreadyIn).toBe(true);
    expect(r.ready).toBe(false);
    expect(r.label).toBe("Already checked in at 7:02 p.m.");
    expect(r.reasons).toEqual([]);
    expect(r.nextStep).toBeNull();
  });

  it("isn't a repeat scan without a recent check-in", () => {
    expect(scanResult(ok).alreadyIn).toBe(false);
    expect(scanResult(ok).checkedInNow).toBe(false);
  });

  it("isn't the scan that checked them in", () => {
    expect(scanResult({ ...ok, checkedInAt: "7:02 p.m.", checkedInByScan: false }).checkedInNow).toBe(false);
  });
});

describe("scanResult for a scan that checked them in", () => {
  it("says they're checked in, with nothing for staff to do", () => {
    const r = scanResult({ ...ok, checkedInAt: "7:02 p.m.", checkedInByScan: true });
    expect(r.checkedInNow).toBe(true);
    expect(r.alreadyIn).toBe(true);
    expect(r.label).toBe("Checked in at 7:02 p.m.");
    expect(r.reasons).toEqual([]);
    expect(r.nextStep).toBeNull();
  });
});

describe("newArrivals", () => {
  it("returns only scans this desk hasn't announced, so polling doesn't replay sounds", () => {
    const waiting = [{ scanId: "a" }, { scanId: "b" }, { scanId: "c" }];
    expect(newArrivals(waiting, new Set(["a", "c"]))).toEqual([{ scanId: "b" }]);
    expect(newArrivals(waiting, new Set(["a", "b", "c"]))).toEqual([]);
  });
});

describe("initials", () => {
  it("uses the first and last name", () => {
    expect(initials("Jesse Scan")).toBe("JS");
    expect(initials("Ana Maria Lopez")).toBe("AL");
    expect(initials("Cher")).toBe("C");
    expect(initials("  ")).toBe("?");
  });
});
