import { describe, expect, it } from "vitest";
import { parseAccountProfile } from "./profile";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const valid = {
  firstName: " Alex ", lastName: "Climber", phone: "(250) 555-0100",
  emergencyContactName: " Sam Climber ", emergencyContactPhone: "250-555-0199",
};

describe("account settings", () => {
  it("normalizes names and phones without requiring signup-only fields", () => {
    expect(parseAccountProfile(form(valid))).toMatchObject({
      errors: {},
      value: {
        firstName: "Alex", lastName: "Climber", phone: "+12505550100",
        emergencyContactName: "Sam Climber", emergencyContactPhone: "+12505550199",
      },
    });
  });

  it("reports all missing details and retains the submitted values", () => {
    const result = parseAccountProfile(form({ ...valid, firstName: "", phone: "12", emergencyContactPhone: "" }));
    expect(result.errors).toMatchObject({
      firstName: expect.any(String), phone: expect.any(String), emergencyContactPhone: expect.any(String),
    });
    expect(result.values).toMatchObject({ firstName: "", phone: "12", emergencyContactPhone: "" });
  });
});
