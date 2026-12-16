// Needs a Postgres database with the migrations applied (DATABASE_URL).
// Run with `npm run test:db`; CI runs it against its own database.
// Stored demo usernames (#128): unique per gym, plain ASCII, never changed by
// a name edit, and the demo login finds each climber by it (or by a unique email).
import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { randomStudentId } from "./student-id";
import type { FormState } from "./types";

const SLUG = "test-usernames";
const OTHER_SLUG = "test-usernames-other";
const auth = vi.hoisted(() => ({ gymId: "", slug: "" }));

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));
vi.mock("@/features/auth/staff", () => ({
  isStaff: async () => true,
  getStaffContext: async () => ({ id: null, gymId: auth.gymId, role: "DESK" }),
  requireStaff: async () => {},
}));
vi.mock("@/features/auth/queries", () => ({
  getCurrentUser: async () => null,
  getSessionClimberId: async () => null,
}));
vi.mock("@/features/auth/session", () => ({ setSession: vi.fn() }));
vi.mock("@/lib/log", () => ({ logEvent: vi.fn() }));
vi.mock("@/lib/gym", () => ({
  getGym: async () => db.gym.findUniqueOrThrow({ where: { slug: auth.slug } }),
  getGymById: async (id: string) => db.gym.findUnique({ where: { id } }),
}));

const { createClimberAtDesk, updateClimber } = await import("./actions");
const { findClimberIdByEmail, findClimberIdByUsername } = await import("@/features/auth/mock-users");

const IDLE: FormState = { status: "idle" };
let gymId = "";
let otherGymId = "";
let n = 0;

beforeAll(async () => {
  await cleanUp();
  gymId = (await db.gym.create({ data: { name: "Usernames test gym", slug: SLUG } })).id;
  otherGymId = (await db.gym.create({ data: { name: "Usernames other gym", slug: OTHER_SLUG } })).id;
});

beforeEach(async () => {
  auth.gymId = gymId;
  auth.slug = SLUG;
  for (const id of [gymId, otherGymId]) await db.climber.deleteMany({ where: { gymId: id } });
});

afterAll(async () => {
  await cleanUp();
  await db.$disconnect();
});

async function cleanUp() {
  for (const slug of [SLUG, OTHER_SLUG]) {
    const gym = await db.gym.findUnique({ where: { slug } });
    if (!gym) continue;
    await db.climber.deleteMany({ where: { gymId: gym.id } });
    await db.gym.delete({ where: { id: gym.id } });
  }
}

// Each call is a different person (own phone and birthday), so the
// possible-duplicate warning stays out of the way.
function form(firstName: string, lastName: string, extra: Record<string, string> = {}): FormData {
  n += 1;
  const data = new FormData();
  const fields = {
    firstName,
    lastName,
    studentId: randomStudentId(),
    phone: `250-555-${String(1000 + n)}`,
    email: "",
    dateOfBirth: `19${60 + (n % 39)}-0${1 + (n % 9)}-1${n % 9}`,
    ...extra,
  };
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function add(firstName: string, lastName: string, extra: Record<string, string> = {}): Promise<string> {
  try {
    await createClimberAtDesk(IDLE, form(firstName, lastName, extra));
  } catch (error) {
    // A successful add redirects to the new climber's page.
    return (error as Error).message.replace(/^redirect \/desk\/customers\//, "").replace(/\?added=1$/, "");
  }
  throw new Error("expected a redirect");
}

const usernameOf = async (id: string) => (await db.climber.findUniqueOrThrow({ where: { id } })).username;

describe("stored usernames", () => {
  it("gives two climbers with the same name different usernames, and each can log in", async () => {
    const first = await add("Riley", "Haverford");
    const second = await add("Riley", "Haverford");
    expect(await usernameOf(first)).toBe("riley.haverford");
    expect(await usernameOf(second)).toBe("riley.haverford2");
    expect(await findClimberIdByUsername("riley.haverford")).toBe(first);
    expect(await findClimberIdByUsername("riley.haverford2")).toBe(second);
  });

  it("removes accents and punctuation, so the name can be typed on any keyboard", async () => {
    const zoe = await add("Zoë", "Lefèvre");
    const siobhan = await add("Siobhan", "O'Brien");
    expect(await usernameOf(zoe)).toBe("zoe.lefevre");
    expect(await usernameOf(siobhan)).toBe("siobhan.obrien");
    expect(await findClimberIdByUsername("zoe.lefevre")).toBe(zoe);
    expect(await findClimberIdByUsername("  Siobhan.OBrien ")).toBe(siobhan);
  });

  it("keeps the username when the name is edited", async () => {
    const id = await add("Jamie", "Brown");
    const edit = form("Jamie", "Browne");
    edit.set("studentId", (await db.climber.findUniqueOrThrow({ where: { id } })).studentId ?? "");
    edit.set("phone", "250-555-0001");
    edit.set("dateOfBirth", "1990-01-01");
    await updateClimber(id, IDLE, edit);
    expect(await db.climber.findUniqueOrThrow({ where: { id } })).toMatchObject({ lastName: "Browne", username: "jamie.brown" });
    expect(await findClimberIdByUsername("jamie.brown")).toBe(id);
    expect(await findClimberIdByUsername("jamie.browne")).toBeUndefined();
  });

  it("is unique per gym, so the same name in another gym starts again at the plain one", async () => {
    await add("Sam", "Lee");
    auth.gymId = otherGymId;
    auth.slug = OTHER_SLUG;
    const other = await add("Sam", "Lee");
    expect(await usernameOf(other)).toBe("sam.lee");
    expect(await findClimberIdByUsername("sam.lee")).toBe(other);
  });

  it("still finds a climber made outside the app (no stored username) by their name", async () => {
    const { id } = await db.climber.create({
      data: { gymId, firstName: "Old", lastName: "Row", dateOfBirth: new Date("1990-01-01T00:00:00Z") },
    });
    expect(await findClimberIdByUsername("old.row")).toBe(id);
  });

  it("finds a climber by email only when exactly one has it", async () => {
    const solo = await add("Dana", "Solo", { email: "Dana.Solo@Example.test" });
    await add("Pat", "Parent", { email: "family@example.test" });
    await add("Kid", "Parent", { email: "family@example.test" });
    expect(await findClimberIdByEmail("dana.solo@example.test")).toBe(solo);
    expect(await findClimberIdByEmail("family@example.test")).toBeUndefined();
    expect(await findClimberIdByEmail("nobody@example.test")).toBeUndefined();
  });
});
