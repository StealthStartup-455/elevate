// Needs a Postgres database with the migrations applied (DATABASE_URL).
// Run with `npm run test:db`; CI runs it against its own database.
// Remove climber (#288): everything on their file goes, nobody else's.
import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { randomStudentId } from "./student-id";

const SLUG = "test-remove-climber";
const auth = vi.hoisted(() => ({ staff: true, gymId: "" }));

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));
vi.mock("@/features/auth/staff", () => ({
  isStaff: async () => auth.staff,
  getStaffContext: async () => (auth.staff ? { id: null, gymId: auth.gymId, role: "DESK" } : null),
  requireStaff: async () => {
    if (!auth.staff) throw new Error("redirect /login");
  },
}));
vi.mock("@/features/auth/session", () => ({ setSession: vi.fn() }));
vi.mock("@/lib/log", () => ({ logEvent: vi.fn() }));

const { removeClimber } = await import("./actions");

let gymId = "";

beforeAll(async () => {
  await cleanUp();
  gymId = (await db.gym.create({ data: { name: "Remove test gym", slug: SLUG } })).id;
  auth.gymId = gymId;
});

afterAll(async () => {
  await cleanUp();
  await db.$disconnect();
});

async function cleanUp() {
  const gym = await db.gym.findUnique({ where: { slug: SLUG } });
  if (!gym) return;
  const where = { where: { gymId: gym.id } };
  await db.checkIn.deleteMany(where);
  await db.waiver.deleteMany(where);
  await db.pass.deleteMany(where);
  await db.saleLine.deleteMany(where);
  await db.sale.deleteMany(where);
  await db.product.deleteMany(where);
  await db.climber.deleteMany(where);
  await db.gym.delete({ where: { id: gym.id } });
}

// A climber with a waiver, a check-in and a paid-for day pass.
async function climberWithHistory(productId: string): Promise<string> {
  const { id: climberId } = await db.climber.create({
    data: {
      gymId,
      studentId: randomStudentId(),
      firstName: "Gone",
      lastName: "Soon",
      dateOfBirth: new Date("1995-01-01T00:00:00Z"),
    },
  });
  await db.waiver.create({ data: { gymId, climberId, version: "v1", signedByName: "Gone Soon" } });
  await db.checkIn.create({ data: { gymId, climberId, method: "FRONT_DESK" } });
  const sale = await db.sale.create({
    data: {
      gymId,
      climberId,
      subtotalCents: 100,
      gstRateBps: 0,
      gstCents: 0,
      totalCents: 100,
      tender: "CARD",
      idempotencyKey: climberId,
    },
  });
  const line = await db.saleLine.create({
    data: {
      gymId,
      saleId: sale.id,
      productId,
      name: "Day pass",
      kind: "DAY",
      unitPriceCents: 100,
      quantity: 1,
      lineTotalCents: 100,
    },
  });
  await db.pass.create({ data: { gymId, climberId, kind: "DAY", startsAt: new Date(), saleLineId: line.id } });
  return climberId;
}

const records = async (climberId: string) => {
  const where = { where: { climberId } };
  return [
    await db.climber.count({ where: { id: climberId } }),
    await db.waiver.count(where),
    await db.checkIn.count(where),
    await db.pass.count(where),
    await db.sale.count(where),
    await db.saleLine.count({ where: { sale: { climberId } } }),
  ];
};

describe("removeClimber", () => {
  it("is staff only, stays in the staff member's gym, and deletes just that climber's records", async () => {
    const { id: productId } = await db.product.create({
      data: { gymId, name: "Day pass", kind: "DAY", priceCents: 100 },
    });
    const gone = await climberWithHistory(productId);
    const kept = await climberWithHistory(productId);

    auth.staff = false;
    await expect(removeClimber(gone)).rejects.toThrow("redirect /login");
    auth.staff = true;
    auth.gymId = "00000000-0000-0000-0000-000000000000";
    expect(await removeClimber(gone)).toMatchObject({ ok: false });
    auth.gymId = gymId;
    expect(await records(gone)).toEqual([1, 1, 1, 1, 1, 1]);

    await expect(removeClimber(gone)).rejects.toThrow("redirect /desk/customers");
    expect(await records(gone)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(await records(kept)).toEqual([1, 1, 1, 1, 1, 1]);
    expect(await removeClimber(gone)).toMatchObject({ ok: false });
  });
});
