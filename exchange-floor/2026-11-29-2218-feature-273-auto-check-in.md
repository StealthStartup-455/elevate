# 2026-11-29 22:18 UTC: Scans check in climbers with nothing in the way

- **Developer:** @Khanh150104
- **AI tool / model:** Claude Code
- **Issue / PR:** StealthStartup-455/elevate#273 / PR not opened yet
- **Branch:** `feature/273-auto-check-in`
- **What the agent did:**
  - A climber's scan (`recordScan`, Simulate scan on `/me`) now checks them in right away when nothing is in the way: valid waiver, a membership, day pass or punch card, and not already in within 2 hours. Saved with method `QR`. Anyone else waits for staff, as before.
  - The desk's Check in dialog checks a climber in as soon as the camera reads their barcode, when nothing is in the way. Otherwise it shows what's missing, as before.
  - Desk toast says "Checked in at 3:17 p.m." (ding) for a scan that checked them in, "Already checked in at …" for a repeat scan; the page refreshes so the day's list shows the new visit. The phone says "You're checked in" or "You're already checked in".
  - Moved the body of `checkInClimber` into `saveCheckIn` (`src/features/climbers/check-in.ts`), shared by the desk and scans.
- **Files touched:** `src/features/climbers/check-in.ts` (new), `climbers/actions.ts`, `climbers/components/ManualCheckIn.tsx`, `check-ins/actions.ts`, `check-ins/scan-toast.ts`, `check-ins/components/DeskArrivals.tsx`, `check-ins/components/ScanButton.tsx`, check-ins README, tests (`scan-toast.test.ts`, `actions.db.test.ts`, `e2e/smoke.spec.ts`, `e2e/scan-delivery.spec.ts`).
- **Decisions and why:**
  - `saveCheckIn` is a plain server module, not `"use server"`, so it isn't a public endpoint. Callers check who is asking and pass the gym.
  - A scan's own check-in keeps the `QrScan` row waiting (`finishScans: false`), so every desk still gets a toast. `waitingDeskScans` marks `checkedInByScan` when the latest check-in is at or after the scan. The toast's close clears it, as for repeat scans, and it never shows in Arrivals.
  - Scan check-ins are not saved as `CheckInAttempt` rows: those measure the desk dialog (#251), and nobody at the desk did anything.
  - Only the camera read checks in automatically in the dialog. A typed name, phone or V number (fuzzy, a USB scanner types here too) still needs staff to pick and press Manually check in, so a typo can't check in the wrong person.
- **Gotchas:** e2e runs share one database in file order: a ready climber scanned in an earlier spec stays checked in for 2 hours, so `scan-delivery` now scans only climbers who aren't ready, leaving Demo Valid-Active for the smoke test. This reverses #225's "nobody is checked in until staff do it" for ready climbers; e2e tests that expected "Ready to check in" after a scan now expect "Checked in at". Running e2e twice against the same database leaves Demo Valid-Active checked in for 2 hours.
- **Open follow-ups:** a USB scanner (which types into the search box) could also auto check in on an exact V number match, if the team wants that.
- **Verification:** `npm run lint` clean; `npm run build` passes (first run stopped on the npm security notice, rerun passed); `npm test` 55 files / 504 passed; `npm run test:db` 14 files passed incl. 5 new `recordScan` tests; Playwright smoke, scan-delivery, scan-next-step, offline, manual-check-in, desk-climber-panel, metrics: 29 passed. Camera auto check-in checked with Chromium's fake camera showing a climber's barcode; screenshots in light and dark.
