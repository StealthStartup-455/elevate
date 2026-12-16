# 2026-12-16 20:05 UTC: Stored, unique demo usernames

- **Developer:** @agamkamran02
- **AI tool / model:** Claude Code (claude-sonnet-5-5)
- **Issue / PR:** StealthStartup-455/elevate#128
- **Branch:** `fix/128-unique-demo-usernames`
- **What the agent did:**
  - New nullable `Climber.username`, unique per gym. Set when a climber is created (desk add, demo sign-up, `joinGym` demo and real, legacy `/join`, the seed) and never changed by a name edit.
  - `username.ts`: `first.last` in lowercase ASCII (accents and punctuation removed), a number added on a clash (`riley.haverford2`). `new-username.ts`: picks the next free one in the database, with a retry if two people are added at once.
  - The migration backfills every existing climber (demo accounts keep their `demo-` name, then oldest first, so the earliest keeps the plain name) and then adds the unique index.
  - The demo login looks the username up in the column, and also accepts a climber's email (password: the same email) when exactly one climber in the gym has it. Home (`/me`) and `/me/register` show "Your demo login" in demo mode. The login hint mentions the email.
- **Files touched:** `prisma/schema.prisma`, the new migration, `prisma/seed.ts`, `prisma/DATABASE.md`, `src/features/climbers/{username.ts,new-username.ts,actions.ts,queries.ts,README.md}`, `src/features/auth/{mock-users.ts,actions.ts,components/LoginForm.tsx}`, `src/features/gyms/actions.ts`, `src/features/check-ins/demo-examples.ts`, `src/app/me/{page.tsx,register/page.tsx}`, tests in `src/` and `e2e/demo-usernames.spec.ts`.
- **Decisions and why:**
  - The column is nullable, so rows and tests that insert climbers directly keep working; `usernameFor` falls back to the old name rule for those.
  - A same-name pair keeps working because the earlier one keeps the plain name and the later one gets a 2. Before this only one of them could ever log in, so no working login changes.
  - Email login needs exactly one match: a parent and child can share an email (the seed's Ekam and Nevin Gill do), and the login must not guess between them. It only runs in demo mode, after the demo staff check and before the Supabase login, and only when the password typed equals the email.
  - The username is shown only in demo mode; real accounts sign in with email (#26).
- **Gotchas:** The migration's accent table covers Latin letters and a few extras (ø, ł, đ, ß, æ, œ); other scripts become `climber` and get a number. `joinGym` creates a second Climber row for the target gym, with its own username there. Unit mocks of `@/lib/db` need `climber.findMany` (and `findFirst`) now. Reseeding wipes climbers added by hand.
- **Open follow-ups:** Real sign-in by email code (#26) replaces all of this. #234 (duplicate warning on join) also touches `joinGym`.
- **Verification:** `npx tsc --noEmit` and `npm run lint` clean; `npx vitest run` 754 passed, 2 todo; `npm run test:db` 200 passed (new `username.db.test.ts`: 6); `npm run build` passed on retry after the known Next.js security notice (#283); full Playwright against `next start` on a reseeded database: 122 passed, 4 skipped, 1 failed (my new spec's own locator matched two elements on the kept-alive previous page; fixed, and the spec's 4 tests pass). Checked `/me/register` in dark mode on a phone-width screen.
