# 2026-12-12 02:31 UTC: Refresh and relocate the product website

- **Developer:** @ekamk
- **AI tool / model:** GitHub Copilot (GPT-6.2 Sol)
- **Issue / PR:** StealthStartup-455/elevate#286 / #324
- **Branch:** `fix/286-website-screenshot-refresh`
- **What the agent did:** Moved the static site to `website/`, removed nine unused images, and captured all seven walkthroughs on merged `dev` using fictional data. Updated trial feedback, pricing disclosures, and the feature grid. Added the marketing browser suite to CI and made its assertions less dependent on exact copy.
- **Files touched:** `website/`, `scripts/marketing-theme.ts`, `playwright.marketing.config.ts`, `marketing-tests/product-page.spec.ts`, `.github/workflows/ci.yml`, and the repository's deployment, style and architecture docs.
- **Decisions and why:** Keep approved pricing, disclose that import is not available, and paraphrase mock trial feedback anonymously rather than imply an endorsement. Capture the current desk header and an active climber; exclude the demo-only scan control from the barcode image.
- **Gotchas:** The standalone site still needs `website/vercel.json` to avoid detection as the main Next.js app. Slow local image loads exhausted Playwright's default test timeout. The marketing suite now allows more time for image decoding and keeps representative screenshot artifacts without reducing viewport or accessibility assertions.
- **Open follow-ups:** Coordinate the product-page Vercel Root Directory change from `docs` to `website` with deployment of this PR, then verify the public site. No app project settings change.
- **Verification:** `npm run test:marketing` passed all eight viewport and theme combinations. `npm run lint`, `npm run build`, `npm run docs:check`, and `git diff --cached --check` passed. Visually reviewed light and dark browser captures and verified all seven walkthroughs and their dimensions.
- **CI follow-up:** Fixed the desk check-in keyboard search test's stale last-name-first panel assertion without changing the app or the workflow. `npm run lint` passed and `npx playwright test e2e/desk-checkin.spec.ts` passed all eight tests against a freshly seeded local database.
