import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser, findDemoStaffSession } from "./queries";
import { signDemoDeskSession } from "./demo-credentials";
import { getAccountProfile } from "@/features/climbers/profile-queries";
import { updateAccountProfile } from "@/features/climbers/profile-actions";

const fake = vi.hoisted(() => ({
  getUser: vi.fn(),
  updateUser: vi.fn(),
  findStaff: vi.fn(),
  findClimber: vi.fn(),
  findClimbers: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: fake.getUser, updateUser: fake.updateUser } }),
}));
vi.mock("@/lib/db", () => ({
  db: {
    staff: { findFirst: fake.findStaff },
    climber: { findFirst: fake.findClimber, findMany: fake.findClimbers },
  },
}));
vi.mock("./session", () => ({ getActiveClimberId: vi.fn(), getDemoClimberId: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
  fake.getUser.mockResolvedValue({ data: { user: { id: "legacy-user", user_metadata: {} } } });
  fake.findStaff.mockResolvedValue(null);
  fake.findClimbers.mockResolvedValue([{ id: "legacy-climber" }]);
  fake.findClimber.mockResolvedValue({
    firstName: "Alex", lastName: "Climber", studentId: "V90123456", phone: "+12505550100", email: null,
    dateOfBirth: new Date("1990-01-01"),
  });
});

describe("legacy customer profiles", () => {
  it("uses saved account settings rather than stale signup metadata for future gym joins", async () => {
    fake.getUser.mockResolvedValue({ data: { user: { id: "legacy-user", user_metadata: {
      firstName: "Old", lastName: "Name", studentId: "", phone: "+12505550101",
      email: "", dateOfBirth: "1990-01-01",
      emergencyContactName: "Old Contact", emergencyContactPhone: "+12505550102",
    } } } });
    fake.findClimber.mockResolvedValue({
      firstName: "New", lastName: "Name", studentId: null, phone: "+12505550103", email: null,
      dateOfBirth: new Date("1990-01-01"),
      emergencyContactName: "New Contact", emergencyContactPhone: "+12505550104",
    });
    expect((await getCurrentUser())?.customerProfile).toMatchObject({
      firstName: "New", phone: "+12505550103", studentId: "",
      emergencyContactName: "New Contact", emergencyContactPhone: "+12505550104",
    });
  });

  it("uses an existing customer record when signup metadata is absent", async () => {
    expect(await getCurrentUser()).toMatchObject({
      customerProfile: {
        firstName: "Alex", lastName: "Climber", studentId: "V90123456", phone: "+12505550100",
        email: "", dateOfBirth: "1990-01-01",
      },
    });
    expect(fake.findClimber).toHaveBeenCalledWith(expect.objectContaining({
      where: { authUserId: "legacy-user" },
    }));
  });

  it("does not copy invalid metadata and leaves incomplete profiles for the completion form", async () => {
    fake.getUser.mockResolvedValue({ data: { user: { id: "legacy-user", user_metadata: {
      firstName: "Alex", lastName: "Climber", phone: "12", email: "", dateOfBirth: "impossible",
    } } } });
    fake.findClimber.mockResolvedValue(null);
    expect((await getCurrentUser())?.customerProfile).toBeUndefined();
  });

  it("reloads saved account settings even when a legacy account cannot yet join a gym", async () => {
    const savedSettings = {
      firstName: "Legacy", lastName: "Customer", phone: "+12505550101",
      emergencyContactName: "Emergency Contact", emergencyContactPhone: "+12505550102",
    };
    fake.findClimber.mockResolvedValue(null);
    fake.findClimbers.mockResolvedValue([]);
    let metadata: Record<string, string> = {};
    fake.getUser.mockImplementation(async () => ({ data: { user: { id: "legacy-user", user_metadata: metadata } } }));
    fake.updateUser.mockImplementation(async ({ data }: { data: Record<string, string> }) => {
      metadata = { ...metadata, ...data };
      return { error: null };
    });
    const form = new FormData();
    for (const [key, value] of Object.entries(savedSettings)) form.set(key, value);
    expect(await updateAccountProfile({ status: "idle" }, form)).toMatchObject({ status: "success" });
    expect((await getCurrentUser())?.customerProfile).toBeUndefined();
    expect(await getAccountProfile()).toEqual(savedSettings);
  });
});

describe("demo owner verification", () => {
  it("loads the signed owner and rejects edited or legacy raw gym cookies", async () => {
    const owner = { id: "owner", gymId: "new-gym", role: "OWNER", demoPasswordHash: "credential" };
    fake.findStaff.mockResolvedValue(owner);
    const token = signDemoDeskSession(owner);
    expect(await findDemoStaffSession(token)).toEqual({ id: "owner", gymId: "new-gym", role: "OWNER" });
    expect(fake.findStaff).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "owner", active: true, demoPasswordHash: { not: null } },
    }));
    expect(await findDemoStaffSession(token.replace("owner", "another-owner"))).toBeNull();
    expect(await findDemoStaffSession("known-gym-id")).toBeNull();
    fake.findStaff.mockResolvedValue(null);
    expect(await findDemoStaffSession(token)).toBeNull();
  });
});
