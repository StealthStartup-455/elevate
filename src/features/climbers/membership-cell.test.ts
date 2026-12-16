import { describe, expect, it } from "vitest";
import { membershipCell } from "./membership-cell";

describe("membershipCell", () => {
  it("shows an active membership with when it renews or ends", () => {
    expect(membershipCell("active", "2026-12-24", true)).toEqual({ status: "ok", label: "Active", line: "Renews Dec 24" });
    expect(membershipCell("active", "2026-12-24", false)).toEqual({
      status: "ok",
      label: "Active",
      line: "Runs until Dec 24",
    });
  });

  it("shows an expired membership with the day it ended", () => {
    expect(membershipCell("expired", "2026-11-24", false)).toEqual({ status: "bad", label: "Expired", line: "Ended Nov 24" });
  });

  it("says Revoked for an ended membership staff revoked, still with the date", () => {
    expect(membershipCell("expired", "2026-11-24", false, true)).toEqual({
      status: "bad",
      label: "Revoked",
      line: "Ended Nov 24",
    });
  });

  it("only an ended membership can be revoked", () => {
    expect(membershipCell("active", "2026-12-24", true, true).label).toBe("Active");
  });

  it("has no date for a paused membership or none at all", () => {
    expect(membershipCell("paused", "2026-12-24", true)).toEqual({ status: "warn", label: "Paused", line: null });
    expect(membershipCell("none", undefined, undefined)).toEqual({ status: "neutral", label: "No membership", line: null });
  });
});
