# 2026-12-11 20:41 UTC: Desk climber panel shows "First Last", not "Last, First"

- **Developer:** @SethMess
- **AI tool / model:** Claude Code (claude-sonnet-5-5)
- **Issue / PR:** StealthStartup-455/elevate#298
- **Branch:** `fix/298-climber-panel-name-order`
- **What the agent did:**
  - Desk climber panel header now shows `firstName lastName`, matching the check-in list, Customers, POS and the customer page. It previously showed `lastName, firstName`.
  - Removed a now-stale comment in the e2e helper that documented the old "Last, First" order.
- **Files touched:** `src/features/check-ins/components/ClimberProfile.tsx`, `e2e/desk-arrivals.ts`
- **Decisions and why:** No shared name-formatting helper exists anywhere in the codebase; every other call site inlines `` `${firstName} ${lastName}` ``, so the panel now does the same rather than introducing a new helper for one call site.
- **Gotchas:** None. No test asserted the old order, only a comment.
- **Open follow-ups:** None.
- **Verification:** `npm run lint` clean; `npx tsc --noEmit` clean (after `npx prisma generate`, which was stale going into this task — unrelated to this change); `npm test` 530 passed, 2 todo; `npm run test:db` 194 passed (after `npm run db:migrate` applied migrations already on `dev` but not yet applied locally — also unrelated); `npm run build` passed on retry after the known Next.js security-advisory stop (#283); Playwright (`e2e/scan-next-step.spec.ts`, `e2e/smoke.spec.ts`) against `npm run start` — 7 passed. Port 3000 on this machine was held by an unrelated local tool, so `next start` was run on `PORT=3001` with `E2E_BASE_URL` pointed at it instead of Playwright's own `webServer` (which would otherwise silently reuse whatever answers on :3000).
