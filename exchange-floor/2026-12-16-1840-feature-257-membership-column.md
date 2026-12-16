# 2026-12-16 18:40 UTC: Membership column on the Customers and Check-in tables

- **Developer:** @agamkamran02
- **AI tool / model:** Claude Code (claude-sonnet-5-5)
- **Issue / PR:** StealthStartup-455/elevate#257
- **Branch:** `feature/257-membership-column`
- **What the agent did:**
  - Customers (`/desk/customers`) and Check-in (`/desk`) each have a Membership column: a `StatusPill` (✓ Active, ! Paused, ✕ Expired, No membership) with the date under it (Renews / Runs until / Ended). An ended membership staff revoked (#241) says ✕ Revoked.
  - New `features/climbers/membership-cell.ts` holds the pill wording; the customer page now uses its `MEMBERSHIP_PILL` map instead of its own copy.
  - New `getRevokedClimberIds` in `features/pos/revoke.ts`: one query per page, instead of `getMembershipRevoke` per row.
- **Files touched:** `src/features/climbers/{membership-cell.ts,components/ClimberTable.tsx}`, `src/features/check-ins/{queries.ts,components/DeskDayTable.tsx}`, `src/features/pos/revoke.ts`, `src/app/desk/{page.tsx,customers/page.tsx,customers/[climberId]/page.tsx}`, tests in `e2e/` and `src/`, `CHANGELOG.md`.
- **Decisions and why:**
  - Check-in gets its own Membership column beside Badge rather than folding it into Badge: Badge is how they got in that visit (it can be a day pass for a member), Membership is whether it is good now.
  - A revoked membership shows the pill "Revoked" and the line "Ended <date>"; the reason stays on the customer page (staff only).
  - Blocked-arrival rows span the new column (`colSpan` 3).
- **Gotchas:** Rows are taller (two lines) where there is a date. `queries.db.test.ts` now clears `Staff` rows because the new test creates one to revoke with. Lint reads "#257" inside a test name string as a colour, so test names leave the issue number out.
- **Open follow-ups:** None. Sorting Customers by membership was not asked for.
- **Verification:** `npx tsc --noEmit` and `npm run lint` clean; `npm run docs:check` passed; `npx vitest run` 747 passed, 2 todo; `npm run test:db` 195 passed; `npm run build` passed on retry after the known Next.js security notice (#283); Playwright against `next start` on port 3100 (customers-list, desk-checkin, revoke-membership, blocked-arrival-row, customer-profile, desk-climber-panel): 23 passed. Both tables checked in light and dark at 1280px.
