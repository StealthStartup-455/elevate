import { db } from "@/lib/db";
import { pickUsername, usernameBase } from "./username";

// Gives a new climber their stored username (#128). Server only.

// Anything with climber.findMany: the database client, or a transaction.
type Client = {
  climber: {
    findMany(args: {
      where: { gymId: string; username: { startsWith: string } };
      select: { username: true };
    }): PromiseLike<{ username: string | null }[]>;
  };
};

/**
 * The first free username for this name in the gym. Inside a transaction that
 * already holds the gym lock (joinGym), this is all that's needed. Elsewhere
 * use createWithUsername, which also copes with two people being added at the
 * same moment.
 */
export async function nextUsername(
  client: Client,
  gymId: string,
  firstName: string,
  lastName: string,
): Promise<string> {
  const base = usernameBase(firstName, lastName);
  const rows = await client.climber.findMany({
    where: { gymId, username: { startsWith: base } },
    select: { username: true },
  });
  return pickUsername(firstName, lastName, rows.map((r) => r.username));
}

/**
 * Creates a climber with a username nobody in the gym has. If another person
 * took the same name between the check and the insert, the database's unique
 * rule stops it and this picks the next number and tries again. Any other
 * unique clash (the student ID) is thrown for the caller to handle.
 */
export async function createWithUsername<T>(
  gymId: string,
  firstName: string,
  lastName: string,
  create: (username: string) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const username = await nextUsername(db, gymId, firstName, lastName);
    try {
      return await create(username);
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      if (code !== "P2002" || attempt >= 5) throw error;
      const taken = await db.climber.findFirst({ where: { gymId, username }, select: { id: true } });
      if (!taken) throw error;
    }
  }
}
