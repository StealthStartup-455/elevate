# 2026-12-11 21:06 UTC: Project documentation in documentation/

- **Developer:** @guerrerj
- **AI tool / model:** Claude Code (claude-opus-5-5)
- **Issue / PR:** StealthStartup-455/elevate#315 / PR to follow
- **Branch:** `docs/315-project-documentation`
- **What the agent did:**
  - Added `documentation/`: an index, `architecture.md`, `routes.md`, `logs.md`, `business.md`, 12 decision records (6 technical, 6 business) and a meeting template, in answer to milestone feedback that the repo had no common place for architecture, routes, logs, or business and technical decisions.
  - Added `scripts/docs.ts` (`npm run docs`, `npm run docs:check`): it writes the page, route handler, server action and log event lists from the code. CI runs `docs:check` after lint.
  - Moved "Logs and errors" and "Finding slow requests" from `DEPLOYMENT.md` to `documentation/logs.md`; linked the index from `README.md`.
- **Files touched:** `documentation/**`, `scripts/docs.ts`, `package.json`, `.github/workflows/ci.yml`, `DEPLOYMENT.md`, `README.md`, this entry.
- **Decisions and why:** `docs/` stays the product page (the developer's call), so documentation lives in `documentation/`. Only text between the `generated` markers in `routes.md` and `logs.md` is rewritten; the rest is hand written. Evidence that names gyms or people stays in the private elevate-docs repo and is linked, never copied. Decision records are drafted from existing issues, PRs and discovery files for the team to confirm in review; none is a past meeting note.
- **Gotchas:** Adding, removing or renaming a page, route handler, server action or log event fails CI until `npm run docs` is run and committed. The log list finds names passed as string literals to `logEvent`, `logWarning`, `logError` and `timed`; a name built at runtime won't be listed.
- **Open follow-ups:** The team should confirm decisions 009 and 010 (both Proposed). A companion PR in elevate-docs replaces its stale README and retires the old architecture draft.
- **Verification:** `npm run lint` passed; `npx tsx scripts/docs.ts --check` passed (37 pages, 3 route handlers, 50 server actions in 12 files, 62 log events); every relative link in the new and changed Markdown resolves. Build and tests not run locally (this workspace can't generate the Prisma client); no application code changed.
