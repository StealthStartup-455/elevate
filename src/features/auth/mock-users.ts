// Static stand-in for real accounts until auth exists: every climber in the
// database can "log in" with their username as both username and password.
// Nothing here is a secret. It only works in demo mode (demo-mode.ts): under
// `next dev`, or on the hosted staging demo, never in production.
import { DEMO_USERNAME_PREFIX } from "@/features/climbers/demo-accounts";
import { db } from "@/lib/db";
import { getGym } from "@/lib/gym";

// Staff demo login for the front desk.
export const DESK_USERNAME = "desk";
// The same desk as a manager, who also sees the metrics page (#251).
export const MANAGER_USERNAME = "manager";

type NamedClimber = { firstName: string; lastName: string };

// "jordan.roy": first and last name, lowercase, no spaces.
function nameUsername(climber: NamedClimber): string {
  return `${climber.firstName}.${climber.lastName}`.toLowerCase().replace(/\s+/g, "");
}

// The username a climber logs in with (their password is the same): the one
// stored when they were created (#128), so a name edit never changes it. Rows
// made outside the app have none yet, so those fall back to the name.
export function usernameFor(
  climber: NamedClimber & { externalId: string | null; username?: string | null },
): string {
  if (climber.username) return climber.username;
  return climber.externalId?.startsWith(DEMO_USERNAME_PREFIX)
    ? climber.externalId
    : nameUsername(climber);
}

// The climber's id for a username, or undefined if there is no such account.
// Demo accounts and every climber in the gym match, including new sign ups.
export async function findClimberIdByUsername(
  username: string,
): Promise<string | undefined> {
  const wanted = username.trim().toLowerCase();
  const gym = await getGym();
  const stored = await db.climber.findFirst({
    where: { gymId: gym.id, username: wanted },
    select: { id: true },
  });
  if (stored) return stored.id;
  // Rows with no stored username (made outside the app) still log in by name.
  const unnamed = await db.climber.findMany({
    where: { gymId: gym.id, username: null },
    select: { id: true, firstName: true, lastName: true, externalId: true },
  });
  return unnamed.find((c) => usernameFor(c) === wanted)?.id;
}

// The climber's id for an email, in demo mode only, and only when exactly one
// climber in the gym has it. A parent and child can share an email, and the
// login must not guess between them.
export async function findClimberIdByEmail(email: string): Promise<string | undefined> {
  const wanted = email.trim().toLowerCase();
  if (!wanted) return undefined;
  const gym = await getGym();
  const matches = await db.climber.findMany({
    where: { gymId: gym.id, email: { equals: wanted, mode: "insensitive" } },
    select: { id: true },
    take: 2,
  });
  return matches.length === 1 ? matches[0].id : undefined;
}
