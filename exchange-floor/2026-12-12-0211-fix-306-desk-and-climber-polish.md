# 2026-12-12 02:11 UTC: Polish desk arrivals and climber onboarding

- **Developer:** @ekamk
- **AI tool / model:** GitHub Copilot (GPT-6.2 Sol)
- **Issue / PR:** StealthStartup-455/elevate#306, StealthStartup-455/elevate#304, StealthStartup-455/elevate#300 / PR containing this entry
- **Branch:** `fix/306-desk-and-climber-polish`
- **What the agent did:**
  - Kept desk tabs on one scrollable row on phones and gave the hourly chart the full content width.
  - Moved Check-in notices below all of the busyness information without changing polling, dismissal, or notifications on other desk pages.
  - Routed staff without a climber session from `/me` to the desk, showed the current waiver state on `/me/register`, and routed complete profiles from `/me/profile` to Account settings.
  - Added explicit **Join** and **Open** buttons to Explore, with a named confirmation dialog before joining.
- **Files touched:** `src/app/{desk,me}/`, `src/proxy.ts`, `src/features/check-ins/components/{DeskArrivals,HourlyBars}.tsx`, `src/features/gyms/components/GymSearch.tsx`, and the affected `e2e/` flows.
- **Decisions and why:** Keep one arrivals poller in the desk layout so navigating doesn't lose scan state. Render notices inline only on Check-in so they cannot cover the summary. Keep profile setup available when a real account doesn't have a valid profile yet.
- **Gotchas:** Use `localhost`, not `127.0.0.1`, in the local Playwright base URL. Chromium navigation kept the secure demo session on both, but Playwright API calls on the IP went back to login (the waiver PDF response became HTML).
- **Open follow-ups:** None.
- **Verification:** `npm run lint`, `npm run build`, `npm run docs:check`, and `git diff --check` passed. `npm test`: 547 passed, 2 todo. The eight-spec browser run passed 24 of 25; the lone PDF assertion passed in the localhost rerun of `e2e/gym-onboarding.spec.ts` (2 passed). Final production rerun of `e2e/demo-fixes.spec.ts`, `e2e/pre-join.spec.ts`, and `e2e/release.spec.ts` on localhost: 5 passed. Checked the desk and Explore at 375px in light and dark.
- **CI follow-up:** Fixed the desk check-in keyboard search test's stale last-name-first panel assertion without changing the app or the workflow. `npm run build` passed and `npx playwright test e2e/desk-checkin.spec.ts` passed all eight tests against the local production build.
