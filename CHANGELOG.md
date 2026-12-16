# Changelog

What changed in each release of Elevate, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

The app's version comes from the latest `vX.Y.Z` git tag, not from this file (see "Releases" in `CONTRIBUTING.md` and `scripts/app-version.mjs`). When you ship a release, move the **Unreleased** items under a new version heading with the release date, and tag `main` as `CONTRIBUTING.md` describes.

Numbers like #83 are pull requests; "(#62)" after an item is its issue when that helps.

## [Unreleased]

Everything merged into `dev` since `v0.2.0` (Milestones 3 to 5).

### Sprint 1 demo fixes

The small fixes from the demo-readiness review (#55) that change what a gym owner sees first.

- The desk can give a new climber a no-charge day pass, so a sign-up with a waiver can check in straight away (#83, D1).
- Generated busyness data is labelled on screen (#82, D3).
- Empty pages are hidden from the desk and climber menus (#81, D4).
- The placeholder waiver signs in under a second instead of 5 seconds (#80, D5).
- The seed gym has a fictional name (#112, D6).
- Not done yet: sound-alike names and nicknames in search (D2, #63).

### Added

- **Accounts and access:** a stored, unique demo username for every climber (accents removed, a number added on a clash, kept when the name is edited), shown on Home and accepted with the climber's email too (#128); real sign-in and sign-out with Supabase Auth (#75); staff and members only see their own gym (#123); a signed-in climber at the desk gets a staff-only page (#106); revoke, hours, events, class types and waiver wording are manager-only (#268); create gyms through Elevate (#183); gym branding and logo settings (#284).
- **Waivers:** climbers sign the gym's own waiver (#118); download a signed waiver as a PDF (#170); managers edit the waiver wording (#181); warnings before a waiver runs out, with early renewal (#281).
- **Check-in:** a desk Check-in screen with the day's check-ins and paging (#174); a climber panel beside it (#184); student IDs, a climber barcode and camera check-in (#230), with the desk camera always scanning in the background (#279); walk-in scans as a non-blocking toast (#228); the climber sees whether a scan checked them in, and why not (#313); a ✓ for a normal visit in the Message column (#282).
- **Customers:** read-only climber details with an Edit button (#116); new climbers open on the waiver step (#115); duplicate climber warnings (#231); custom labels (#261); emergency contacts, account settings and staff notes (#285); a Remove climber button (#290).
- **Sales:** a desk POS for passes, memberships and rentals (#119) with checkout (#178), cash change and 5 cent rounding (#253), a reason required to revoke a membership (#258); a climber Purchase tab with purchase history (#126).
- **Climber app:** tabs, a gym calendar and a desk Events editor (#176); a desk calendar (#262); clearer busyness hours (#287).
- **Gym managers:** value-proposition metrics and a Metrics page (#252).
- **Import:** reading and cleaning RGP exports for the import checker, part A (#141).
- **Operations:** staging deploys on every merge to `dev` (#72, #73); `npm run staging:reset` and a reset action in GitHub Actions (#160, #233); `npm run local` to set up and run the app in one command (#172); the app version from git on the desk, in About on `/me` and at `/api/version` (#79, #113); request timing logs with `PERF_LOG` (#100); a release check that walks the pilot journey (#121); demo device frames at `/demo` and `/demo-phone` (#185).
- **Product page:** owner-focused copy, demo reels, live demo links and Vercel hosting (#74, #122, #187, #189, #311).

### Changed

- The demo scan is called a simulation (#114), and its QR code holds the member code (#226).
- Scan messages say the desk will help, and the desk offers the fix (#117).
- The desk polls less, loads less, ignores old scans and shows one dialog at a time (#107, #108).
- Climbing jargon is replaced with plain words such as "wall reset" (#276).
- The student ID (V number) is optional for non-students (#260).
- POS climber search sits in the header (#259); the Check in dialog has a POS button (#238), Sign waiver, Look at waiver and the pass badge (#266), and Check in after a sale (#290).
- Saved bank details were removed (#278).
- The Exchange Floor is one file per entry (#104). The repository has an all-rights-reserved licence (#76).

### Fixed

- Desk scans are no longer lost; they wait until staff deal with them, on every desk page (#140).
- Release-candidate and demo display fixes before the Milestone 3 demo (#150, #159).
- Many desk, POS and phone bugs (#220).
- Error pages only mention an error code when there is one (#227).
- POS opens the climber again after Change climber (#256).
- Only the picked membership tile is teal (#269).
- CI jobs are pinned to Ubuntu 24.04 so end-to-end tests can install Chromium (#78).

## [0.2.0] - 2026-10-15

Milestone 2: the first demo. Tagged `v0.2.0` on `dev` at `0fc95da`.

### Added

- Project setup, contributing rules, the three-branch workflow and a branch-name check in CI (#2, #4, #7, #9).
- The Exchange Floor, a shared log for AI agents (#10).
- A busyness tracker (#11).
- Account creation for climbers and at the front desk, and account login (#14, #15, #16).
- A mock database, then climbers, login and the desk connected to the database, with manual check-in (#17, #20).
- The style guide, MUI theme and design tokens (#19).
- A demo QR check-in: scan on `/me`, popup on the front desk (#23).
- The product page and logo (#21, #24, #25).

### Fixed

- Membership passes that have not started yet no longer count as active (#22).

[Unreleased]: https://github.com/StealthStartup-455/elevate/compare/v0.2.0...dev
[0.2.0]: https://github.com/StealthStartup-455/elevate/tree/v0.2.0
