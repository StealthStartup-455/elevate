# 2026-12-16 19:44 UTC: Update vite for a critical advisory

- **Developer:** @SethMess
- **AI tool / model:** Claude Code (claude-opus-5-5)
- **Issue / PR:** StealthStartup-455/elevate#330
- **Branch:** `chore/330-vite-audit-fix`
- **What the agent did:** Ran `npm audit fix` (without `--force`). The `vite` that vitest uses goes from 8.3.4 to 8.4.4, which clears GHSA-p4f5-76q4-ffq7 and lets the required `check` job pass again.
- **Files touched:** `package-lock.json`.
- **Decisions and why:** Lockfile only; `package.json` is unchanged. The same command also moved typescript-eslint (8.71.1 to 8.76.0), rolldown, semver and a few other dev packages. The one non-dev package that moved is `source-map-js` (1.2.2 to 1.3.0).
- **Gotchas:** Run `npm ci` after pulling. Open PRs need `dev` merged in to pick this up.
- **Open follow-ups:** `npm audit` still lists 4 non-critical findings (Next.js, #283, and Prisma's `effect`). Both need `--force`, so they are left alone.
- **Verification:** `npm audit --audit-level=critical`, lint, `tsc` and `docs:check` clean; unit 547 passed, 2 todo; db 194 passed; `npm run build` passed on retry after the known Next.js security notice (#283). Playwright was not run locally; CI runs it.
