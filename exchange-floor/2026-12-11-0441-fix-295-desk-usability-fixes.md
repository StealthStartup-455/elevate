# 2026-12-11 04:41 UTC: Small usability fixes from the demo scan

- **Developer:** @SethMess
- **AI tool / model:** Claude Code (claude-opus-5-5)
- **Issue / PR:** StealthStartup-455/elevate#294, #295, #296, #299, #302
- **Branch:** `fix/295-desk-usability-fixes`
- **What the agent did:**
  - Find climber: Enter opens the top match (#295).
  - `useScanErrors` returns one shared empty array on the server, so React's getServerSnapshot error is gone from the dev console (#294).
  - New customer page: removed the developer note about /join (#296).
  - Account settings, the emergency contact editor and the waiver show phones like 250-555-0104 (#299). Stored values are unchanged.
  - Waiver: "Tick each rule to agree" uses the normal heading colour, still red on an error (#302).
- **Files touched:** `FindClimber.tsx`, `scan-errors.ts`, `AccountSettingsForm.tsx`, `EmergencyContactFields.tsx`, `WaiverForm.tsx`, `desk/customers/new/page.tsx`, `e2e/desk-checkin.spec.ts`, `e2e/customer-profile.spec.ts`
- **Decisions and why:** Find climber only lists results for what is typed now. With Enter picking the top match, leftover results from the previous search could open the wrong climber.
- **Gotchas:** #292 (Check in search box not focused) only happens under `next dev`, from React Strict Mode's double mount; a production build focuses the box. #297 (red POS buttons) and part of #298 ("No V number") are earlier decisions (#237/#239, #245).
- **Open follow-ups:** None
- **Verification:** `npm run lint` and `npx tsc --noEmit` clean; `npm run build` passed on retry after the Next.js advisory stop (#283); `npm test` 520 passed, 2 todo; `npm run test:db` 186 passed; Playwright against `next start`: 114 passed, 4 skipped.
