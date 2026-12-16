# 2026-12-16 18:45 UTC: Match sound-alike names and common nicknames in climber search

- **Developer:** @agamkamran02
- **AI tool / model:** Claude Code (claude-sonnet-5-5)
- **Issue / PR:** StealthStartup-455/elevate#63
- **Branch:** `feature/63-sound-alike-search`
- **What the agent did:**
  - `fuzzyScore` (`src/lib/fuzzy.ts`) now also matches a word that sounds the same as a name ("jeff" finds Geoff, "kathryn smith" finds Katherine Smyth) or is a common nickname of it ("bob" finds Robert, both ways). Typing the start of a sound-alike name works too ("jef").
  - The two `it.todo` placeholders in `fuzzy.test.ts` are real tests; `search.test.ts` checks the ranking.
  - `CHANGELOG.md`: the "Not done yet ... (D2, #63)" line now says it is done.
- **Files touched:** `src/lib/fuzzy.ts`, `src/lib/fuzzy.test.ts`, `src/features/climbers/search.test.ts`, `CHANGELOG.md`.
- **Decisions and why:**
  - Sound-alike and nickname matches are a last resort and score lower than a spelling match, so exact matches still rank first.
  - A small hand-written sound code (vowels dropped after the first letter, ph/f, th/t, soft c and g, and so on) instead of a library: enough for names at a front desk, no new dependency. It does not match Sean with Shawn.
  - Nicknames that could be short for several different people are left out of the table on purpose.
  - It is in `fuzzy.ts`, so the manual check-in search, Customers search and the Check-in table all get it.
- **Gotchas:** Matching is looser, so more partial names match ("mar" also finds Mary). Every word of the search still has to match. The seed has no Geoff or Jeff: add them at the desk to try it.
- **Open follow-ups:** None.
- **Verification:** `npx tsc --noEmit` and `npm run lint` clean; `npx vitest run` 747 passed, 2 todo (before the #63 tests were added the todo count was 2 more); `npm run build` passed on retry after the known Next.js security notice (#283). Tried by hand in the running app with Geoff, Jeff, Katherine Smyth and Robert: jeff, geoff, kathryn smith, bob, kate and zach all found the right people, and "jeff smith" and "zzz" found nothing.
