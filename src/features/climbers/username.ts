// The demo login name stored on every climber (#128): plain lowercase ASCII,
// "first.last", with a number added when someone in the gym already has it
// ("riley.haverford2"). Pure, so it can be tested without a database. The
// stored name is set when the climber is created and never changes after, so
// editing a name at the desk doesn't change their login.

// Letters that don't split into a letter and an accent.
const SPECIAL: Record<string, string> = { ß: "ss", æ: "ae", œ: "oe", ø: "o", ł: "l", đ: "d", ı: "i", þ: "th" };

/** Lowercase letters and digits only: "Zoë" is "zoe", "O'Brien" is "obrien". */
function plain(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ßæœøłđıþ]/g, (c) => SPECIAL[c])
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

/** "first.last" in plain ASCII; "climber" when the name has no letters or digits at all. */
export function usernameBase(firstName: string, lastName: string): string {
  return [plain(firstName), plain(lastName)].filter(Boolean).join(".") || "climber";
}

/**
 * The first free username for this name: the plain one, or with 2, 3, ...
 * added. `taken` are the usernames already in the gym (any case).
 */
export function pickUsername(firstName: string, lastName: string, taken: Iterable<string | null>): string {
  const used = new Set<string>();
  for (const name of taken) if (name) used.add(name.toLowerCase());
  const base = usernameBase(firstName, lastName);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) if (!used.has(`${base}${n}`)) return `${base}${n}`;
}
