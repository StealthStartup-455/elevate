import { afterEach, describe, expect, it } from "vitest";
import { clearScanErrors, currentScanErrors, dismissScanError, reportScanError } from "./scan-errors";

// The store behind the desk's red scan toasts (#272).

afterEach(() => clearScanErrors());

describe("scan errors", () => {
  it("keeps what was read, so Check in can start with it", () => {
    reportScanError("No climber has V00000001.", "V00000001");
    expect(currentScanErrors()).toMatchObject([{ message: "No climber has V00000001.", text: "V00000001" }]);
  });

  it("dismisses one by id, and keeps only the newest three", () => {
    for (const n of [1, 2, 3, 4]) reportScanError(`Error ${n}`, String(n));
    expect(currentScanErrors().map((e) => e.message)).toEqual(["Error 2", "Error 3", "Error 4"]);
    dismissScanError(currentScanErrors()[0].id);
    expect(currentScanErrors().map((e) => e.message)).toEqual(["Error 3", "Error 4"]);
  });
});
