// Fuzzy text matching for search boxes. Rock Gym Pro only does exact
// matches; staff should find "Jamie Chen" from "jmie", "chen jam" or "jamei".

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

// Letters of `pattern` appear in order in `text` ("jmch" in "jamie chen").
// Scores higher for matches at word starts and runs of consecutive letters.
function subsequenceScore(text: string, pattern: string): number {
  let score = 0;
  let t = 0;
  let previous = -2;
  for (const ch of pattern) {
    t = text.indexOf(ch, t);
    if (t === -1) return 0;
    score += 1;
    if (t === 0 || text[t - 1] === " ") score += 2;
    if (t === previous + 1) score += 1.5;
    previous = t;
    t += 1;
  }
  return score;
}

// Edit distance of at most 1, counting a swap of two neighbours as one edit.
function withinOneEdit(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) {
    return (
      a.slice(i + 1) === b.slice(i + 1) ||
      (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
    );
  }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}

// Common nicknames. Every name in a row is treated as the same person, so
// "bob" finds Robert and "robert" finds Bobby (#63). Names that could be
// short for several different people are left out on purpose.
const NICKNAME_GROUPS = [
  "robert rob robbie bob bobby bert",
  "william will willy billy bill",
  "richard rick ricky dick rich",
  "james jim jimmy jamie jimbo",
  "john johnny jack jon",
  "michael mike mikey mick",
  "thomas tom tommy",
  "edward ed eddie ted teddy ned",
  "david dave davey",
  "daniel dan danny",
  "matthew matt matty",
  "christopher chris topher kit",
  "anthony tony",
  "joseph joe joey",
  "samuel sam sammy",
  "benjamin ben benny benji",
  "nicholas nick nicky",
  "alexander alex xander sandy",
  "andrew andy drew",
  "steven stephen steve stevie",
  "charles charlie chuck chas",
  "elizabeth liz lizzie beth betty eliza libby",
  "katherine kathryn catherine kate katie kathy cathy kat katy",
  "margaret maggie meg peggy marge",
  "jennifer jen jenny",
  "rebecca becca becky",
  "patricia pat patty trish tricia",
  "susan sue suzy susie",
  "deborah debbie deb debra",
  "abigail abby abbie",
  "victoria vicky vicki tori",
  "alexandra alexa lexi sandra",
  "jeffrey jeff geoffrey geoff",
  "gregory greg",
  "timothy tim timmy",
  "jonathan jon jonny",
  "zachary zach zack",
  "joshua josh",
  "nathaniel nathan nate nat",
  "frederick fred freddie",
  "henry harry hank",
  "theodore theo ted teddy",
];

const NICKNAMES = new Map<string, Set<string>>();
for (const group of NICKNAME_GROUPS) {
  const names = group.split(" ");
  for (const name of names) {
    const set = NICKNAMES.get(name) ?? new Set<string>();
    for (const other of names) set.add(other);
    NICKNAMES.set(name, set);
  }
}

// A rough "how it sounds" code for an already normalized word: spellings that
// sound alike give the same code (jeff/geoff, kathryn/katherine,
// smith/smyth). Vowels after the first letter are dropped. Not a real
// phonetic algorithm, only enough for names at a front desk.
function soundKey(word: string): string {
  let w = word.replace(/[^a-z]/g, "");
  w = w
    .replace(/^kn/, "n")
    .replace(/^wr/, "r")
    .replace(/^x/, "s")
    .replace(/ph/g, "f")
    .replace(/ck/g, "k")
    .replace(/sch/g, "sk")
    .replace(/tch/g, "ch")
    .replace(/[cs]h/g, "x")
    .replace(/th/g, "t")
    .replace(/wh/g, "w")
    .replace(/gh/g, "")
    .replace(/c(?=[eiy])/g, "s")
    .replace(/g(?=[eiy])/g, "j")
    .replace(/[cq]/g, "k")
    .replace(/z/g, "s");
  const first = w[0] ?? "";
  const rest = w.slice(1).replace(/[aeiouyh]/g, "");
  return (first + rest).replace(/(.)\1+/g, "$1");
}

// Does `term` sound like, or is it a nickname of, one of `words`? Typing the
// start of a name works too once the code has 3+ letters ("jef" finds Geoff).
function soundsLike(words: string[], term: string): boolean {
  if (term.length < 3 || /\d/.test(term)) return false;
  const nicknames = NICKNAMES.get(term);
  const key = soundKey(term);
  return words.some((word) => {
    if (nicknames?.has(word)) return true;
    const wordKey = soundKey(word);
    if (key.length < 2 || wordKey.length < 2) return false;
    return key === wordKey || (key.length >= 3 && wordKey.startsWith(key));
  });
}

/**
 * How well `query` matches `text`: 0 for no match, higher is better.
 * Every word in the query has to match somewhere in the text, in any order.
 * A word matches as a substring, as letters in order, or (for 4+ letters)
 * with one typo against a word in the text. Failing those, a word also
 * matches a name that sounds the same or is a common nickname of it.
 */
export function fuzzyScore(text: string, query: string): number {
  const haystack = normalize(text);
  const words = haystack.split(/\s+/);
  let total = 0;

  for (const term of normalize(query).split(/\s+/).filter(Boolean)) {
    let best = 0;
    const at = haystack.indexOf(term);
    if (at !== -1) {
      // Whole substring: best kind of match, more so at a word start.
      best = term.length * 3 + (at === 0 || haystack[at - 1] === " " ? 3 : 0);
    } else {
      best = subsequenceScore(haystack, term);
      if (term.length >= 4) {
        for (const word of words) {
          // A typo in the whole word ("jamei") or in its start ("tremv" for "tremblay").
          if (withinOneEdit(word, term) || withinOneEdit(word.slice(0, term.length), term)) {
            best = Math.max(best, term.length * 2);
          }
        }
      }
    }
    // Last resort, so it always ranks below a spelling match: sounds the same
    // or is a nickname (#63).
    if (best === 0 && soundsLike(words, term)) best = term.length * 1.5;
    if (best === 0) return 0;
    total += best;
  }
  return total;
}
