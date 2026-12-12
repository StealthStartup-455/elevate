# 2026-12-11 20:41 UTC: Desk climber panel shows "First Last", not "Last, First"

- **Developer:** @SethMess
- **AI tool / model:** Claude Code (claude-sonnet-5-5)
- **Issue / PR:** StealthStartup-455/elevate#298
- **Branch:** `fix/298-climber-panel-name-order`
- **What the agent did:**
  - Desk climber panel header now shows `firstName lastName`, matching the check-in list, Customers, POS and the customer page. It previously showed `lastName, firstName`.
  - Removed a now-stale comment in the e2e helper that documented the old "Last, First" order.
  - After CI's `e2e` check failed on this branch, found and fixed three more e2e specs that hardcoded the old `"Last, First"` panel heading as an expected assertion: `customer-labels.spec.ts` (now uses the existing `CLIMBER` constant, already "Scott Squires"), `desk-checkin.spec.ts` ("Le, Tyler" → "Tyler Le"), and `desk-climber-panel.spec.ts` (its `find()` helper built `` `${last}, ${first}` `` from a "First Last" input; simplified to assert the input name directly).
- **Files touched:** `src/features/check-ins/components/ClimberProfile.tsx`, `e2e/desk-arrivals.ts`, `e2e/customer-labels.spec.ts`, `e2e/desk-checkin.spec.ts`, `e2e/desk-climber-panel.spec.ts`
- **Decisions and why:** No shared name-formatting helper exists anywhere in the codebase; every other call site inlines `` `${firstName} ${lastName}` ``, so the panel now does the same rather than introducing a new helper for one call site.
- **Gotchas:** The initial local verification (unit, db, two `scan-next-step`/`smoke` e2e specs) missed these three specs because they aren't in the files most obviously related to the panel. A `grep` for the literal old strings only turns up what you think to search for — CI's full `e2e` run catches what a partial local run doesn't. Grep for `, ` reversed-name patterns across the whole `e2e/` directory, not just files touched by the diff, before trusting a display-order change is complete.
- **Open follow-ups:** None.
- **Verification:** `npm run lint` and `npx tsc --noEmit` clean; `npm test` 530 passed, 2 todo; `npm run test:db` 194 passed; `npm run build` passed on retry after the known Next.js security-advisory stop (#283); Playwright against `npm run start` on `PORT=3001` (port 3000 on this machine is held by an unrelated local tool, so `E2E_BASE_URL` was pointed at :3001 instead of Playwright's own `webServer`, which would otherwise silently reuse whatever answers on :3000) — `e2e/scan-next-step.spec.ts` + `e2e/smoke.spec.ts` (7 passed) in the first pass, then after the three-spec fix above, `customer-labels.spec.ts` + `desk-checkin.spec.ts` + `desk-climber-panel.spec.ts` (15 passed).
