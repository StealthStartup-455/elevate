# 2026-11-30 15:00 UTC: Desk camera always on, scans barcodes in the background

- **Developer:** Agam Kamran
- **AI tool / model:** Claude Code (claude-sonnet-5-5)
- **Issue / PR:** StealthStartup-455/elevate#272 / PR to follow
- **Branch:** `feature/272-background-barcode-scan`
- **What the agent did:** New `DeskCamera` in the desk layout keeps the camera on (small panel, bottom left) on every desk page. A barcode it reads goes to the new staff-only `scanBarcode` action, which saves a scan exactly like Simulate scan (`saveScan`), so the existing arrival toast, sound and Arrivals list do the rest. Toast colors: green when ready, **yellow** when something stops the check-in (was red), **red** "Can't scan" with a short reason and **Try Manual Check In** for a barcode that isn't a V number or has no climber here. Try Manual Check In opens Check in with `?checkin=<text>` typed in. The Check in dialog stays as it was.
- **Files touched:** `DeskCamera.tsx`, `scan-errors.ts` (+ test), `actions.ts` (`scanBarcode`), `scan-store.ts` (`hasWaitingScan`), `DeskArrivals.tsx`, `BarcodeCamera.tsx` (`renderError`), `desk/layout.tsx`, `ManualCheckIn.tsx` (opens from `?checkin=`), `actions.db.test.ts`, `e2e/manual-check-in.spec.ts`, check-ins README.
- **Decisions:** camera on every desk page (the developer's call); it pauses while a desk dialog is open so only one camera runs. One waiting scan per climber, and the same barcode is ignored for 8 seconds, so holding a barcode up doesn't spam toasts. Red toasts live in a small store (`scan-errors.ts`) so the camera can report them into the same toast stack as arrivals.
- **Gotchas:** the browser asks for camera permission once per site on the first desk page. The test browser has no camera, so e2e checks the "Camera off" text; the real path was checked by hand with a fake camera feed of a barcode (Chromium `--use-file-for-fake-video-capture`): good, not-a-barcode and unknown-V-number cases, and a yellow toast for a climber with no waiver. The panel sits over the bottom left of the page.
- **Open follow-ups:** none.
- **Verification:** lint and `tsc` clean; `npm test` 506 passed; the new db tests (6) pass; Playwright manual-check-in, scan-delivery, scan-next-step, accessibility and offline: 25+ passed. Full suite not run.
