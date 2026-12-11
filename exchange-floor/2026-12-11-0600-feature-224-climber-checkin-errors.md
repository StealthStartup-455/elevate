# 2026-12-11 06:00 UTC: The climber's phone says whether a scan checked them in, and why not

- **Developer:** @zack122
- **AI tool / model:** Claude Code (claude-opus-5-5)
- **Issue / PR:** StealthStartup-455/elevate#224 / PR to follow
- **Branch:** `feature/224-climber-checkin-errors`
- **What the agent did:**
  - New pure `check-ins/climber-result.ts`: `climberCheckIn` turns the climber's newest scan (last 5 minutes), newest check-in (last 2 hours) and waiver/pass status into `none`, `waiting`, `blocked` (with reasons), `cleared`, `checked_in`, `already_in` or `signed_out`. `checkInBlocks` uses the same rules as `saveCheckIn` (waiver first; a day pass or punch card covers an inactive membership). `blockText` holds the phone's words: reason, next step and a link.
  - `recordScan` now returns that result instead of `{ ok, checkedIn, alreadyIn }`. New climber action `myCheckIn` returns it for the signed-in climber.
  - `ScanButton` no longer opens dialogs. Under the barcode it shows a result card (`role="status"`, named "Check-in result") and polls `myCheckIn` every 4 s while the tab is visible, so desk camera scans and staff check-ins reach the phone. Connection failures are a separate warning Alert with **Try again**; the last result stays. The page refreshes its pills when the result changes.
- **Files touched:** `src/features/check-ins/{climber-result.ts,climber-result.test.ts,actions.ts,actions.db.test.ts,README.md,components/ScanButton.tsx,components/CheckInCard.tsx}`, `e2e/{climber,scan-next-step,offline,smoke,scan-delivery}.spec.ts` (`climber.ts` has a new `scanResult` helper).
- **Decisions and why:**
  - The phone only shows what the server saved: "checked in" needs a `CheckIn` row, never a guess from the scan.
  - Reasons are recomputed on every poll (not stored with the scan), so a signed waiver or a bought pass clears a stale error by itself.
  - Inline card instead of a modal: the issue asks for non-blocking feedback that keeps the code on screen.
  - Polling, not push: one cheap query per climber every 4 s, only while the Check in tab is open and visible. Eligibility is only loaded when there's a scan without a check-in.
  - `climberScanMessages` in `scan-messages.ts` is no longer used by the phone but left in place with its tests.
- **Gotchas:** In db tests `Date` is faked, so a second scan in the same fake millisecond as the check-in reads as `checked_in`, not `already_in`; the retry test moves the clock a minute. The barcode card and the blocked card can both show a "Sign the waiver" link; scope e2e lookups with `scanResult(phone)`.
- **Open follow-ups:** The desk camera path (`scanBarcode`) is covered by db tests only; the e2e browser has no camera.
- **Verification:** `npm run lint` clean; `npx tsc --noEmit` clean; `npm test` 530 passed, 2 todo; `npm run test:db` 194 passed; `npm run build` passes (first run stops once on the Next.js advisory notice, #283; rerun completes). Playwright on a fresh seed: offline, scan-delivery, scan-next-step, smoke, accessibility, purchase, release-fixes: 40 passed. Checked the blocked card at 390px in light and dark.
