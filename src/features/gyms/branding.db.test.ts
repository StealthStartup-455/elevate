import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import type { StaffContext } from "@/features/auth/staff";
import { db } from "@/lib/db";
import { saveGymLogo } from "./branding-actions";
import { getDeskBranding } from "./branding";

const session = vi.hoisted(() => ({ staff: null as StaffContext | null }));
vi.mock("@/features/auth/staff", () => ({
  getStaffContext: async () => session.staff,
  requireStaff: async () => {
    if (!session.staff) throw new Error("redirect /login");
  },
}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/log", () => ({ logEvent: vi.fn() }));

const slugs = ["test-branding-own", "test-branding-other"];
let gymId: string;
let otherGymId: string;
let logo: Uint8Array<ArrayBuffer>;

beforeAll(async () => {
  await db.gym.deleteMany({ where: { slug: { in: slugs } } });
  gymId = (await db.gym.create({ data: { name: "Branding gym", slug: slugs[0] } })).id;
  otherGymId = (await db.gym.create({ data: { name: "Other gym", slug: slugs[1] } })).id;
  logo = new Uint8Array(await sharp({
    create: { width: 10, height: 10, channels: 3, background: "navy" },
  }).png().toBuffer());
});
beforeEach(async () => {
  session.staff = { id: null, gymId, role: "OWNER" };
  await db.gym.updateMany({ where: { id: { in: [gymId, otherGymId] } }, data: { logoDataUrl: null } });
});
afterAll(async () => {
  await db.gym.deleteMany({ where: { slug: { in: slugs } } });
  await db.$disconnect();
});

function upload() {
  const form = new FormData();
  form.set("logo", new File([logo], "logo.png", { type: "image/png" }));
  // Neither uploads nor removals may take their gym from client input.
  form.set("gymId", otherGymId);
  return form;
}

describe("gym branding permissions and persistence", () => {
  it.each(["OWNER", "MANAGER"] as const)("lets a %s upload and remove only their own gym logo", async (role) => {
    session.staff!.role = role;
    expect(await saveGymLogo({}, upload())).toEqual({ success: "Gym logo saved." });
    const saved = await db.gym.findUniqueOrThrow({ where: { id: gymId } });
    expect(saved.logoDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(await getDeskBranding()).toEqual({ name: saved.name, logoDataUrl: saved.logoDataUrl, canEdit: true });
    expect((await db.gym.findUniqueOrThrow({ where: { id: otherGymId } })).logoDataUrl).toBeNull();
    const remove = new FormData();
    remove.set("intent", "remove");
    remove.set("gymId", otherGymId);
    expect(await saveGymLogo({}, remove)).toEqual({ success: "Gym logo removed." });
    expect((await db.gym.findUniqueOrThrow({ where: { id: gymId } })).logoDataUrl).toBeNull();
  });

  it("lets desk staff read branding but not change or remove it", async () => {
    await saveGymLogo({}, upload());
    session.staff!.role = "DESK";
    expect(await getDeskBranding()).toMatchObject({ name: "Branding gym", canEdit: false });
    for (const intent of ["upload", "remove"]) {
      const form = upload();
      form.set("intent", intent);
      expect(await saveGymLogo({}, form)).toHaveProperty("error");
    }
    expect((await db.gym.findUniqueOrThrow({ where: { id: gymId } })).logoDataUrl).not.toBeNull();
  });

  it("denies logged-out users and customers without a staff context", async () => {
    session.staff = null;
    await expect(getDeskBranding()).rejects.toThrow("redirect /login");
    expect(await saveGymLogo({}, upload())).toHaveProperty("error");
    const remove = new FormData();
    remove.set("intent", "remove");
    expect(await saveGymLogo({}, remove)).toHaveProperty("error");
  });

  it("keeps the previous logo when a replacement is invalid", async () => {
    await saveGymLogo({}, upload());
    const original = (await db.gym.findUniqueOrThrow({ where: { id: gymId } })).logoDataUrl;
    const invalid = upload();
    invalid.set("logo", new File(["not an image"], "bad.png", { type: "image/png" }));
    expect(await saveGymLogo({}, invalid)).toHaveProperty("error");
    expect((await db.gym.findUniqueOrThrow({ where: { id: gymId } })).logoDataUrl).toBe(original);
  });
});
