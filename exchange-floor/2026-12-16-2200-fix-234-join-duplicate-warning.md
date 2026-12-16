# 2026-12-16 22:00 UTC: Warn before a gym join duplicates a desk-created customer

- **Developer:** @agamkamran02
- **AI tool / model:** Claude Code (claude-sonnet-5-5)
- **Issue / PR:** StealthStartup-455/elevate#234
- **Branch:** `fix/234-join-duplicate-warning`
- **What the agent did:**
  - `joinGym` now runs `findPossibleDuplicates(gym, person, "join")` before it creates a record (real and demo joins), and also when a demo sign-up finishes joining the gym it was made in. A match creates nothing and returns `{ status: "possible-duplicate" }`.
  - The Join dialog (`GymSearch.tsx`) shows "You may already be registered here; ask the front desk." and a **Join anyway** button, which resubmits with `confirmDuplicate=yes`. Nothing about the other record is returned or shown.
  - `findPossibleDuplicates` takes an `except` option (login and climber to leave out) and no longer matches on an empty phone.
- **Files touched:** `src/features/gyms/{actions.ts,components/GymSearch.tsx,README.md}`, `src/features/climbers/{queries.ts,README.md}`, tests in `src/features/gyms/` and `e2e/join-duplicate-warning.spec.ts`, `documentation/logs.md` (new `gym_join_warned` event), `CHANGELOG.md`.
- **Decisions and why:**
  - The warning does not block: the issue calls it the non-blocking alternative from #183, and a real second person with the same name and birthday must still be able to join. "Join anyway" is a deliberate second click.
  - Never links or claims a record from matching details or a student ID. The student ID guard still applies after confirming, so someone whose ID is taken sees the existing "student ID taken" message.
  - The login's own records are excluded, so idempotent and concurrent joins and family accounts (one login, several records) never warn. Another gym's records are never looked at. A same-name child with a different name, or a same-name stranger with a different phone and birthday, doesn't match.
  - A demo sign-up is created in the demo gym before the person picks a gym, so joining that same gym only flips it to joined. That step now gets the check too, against the other records, or the desk's customer would be duplicated unnoticed in the demo gym. The sign-up itself still doesn't warn: that would tell someone about a gym before they joined it.
- **Gotchas:** The existing "does not claim another climber's student ID" db test now confirms the warning first. A server action's return value is the only way the dialog learns about the warning, so `joinGym` returns a value only in that case (a join still redirects). #329 (`fix/128-unique-demo-usernames`) also edits `joinGym`; expect a small merge. Reseed (`npm run db:seed`) before trusting an e2e failure: state from earlier runs makes `smoke`, `purchase` and `waiver-expiry` fail locally.
- **Open follow-ups:** Linking a real account to a desk-created record still needs its own verified, staff-assisted workflow.
- **Verification:** `npx tsc --noEmit`, `npm run lint` and `npm run docs:check` clean; `npx vitest run` 749 passed, 2 todo; `npm run test:db` 202 passed (7 new for the warning); `npm run build` passed on retry after the known Next.js security notice (#283); Playwright against `next start`: new spec 2 passed; full suite 118 passed, 4 skipped, 3 failed (`purchase`, `smoke`, `waiver-expiry`), and those three passed after `npm run db:seed` along with the join specs. Dialog checked on a phone-width screen in light and dark.
