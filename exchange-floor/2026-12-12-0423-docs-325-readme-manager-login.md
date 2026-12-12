# 2026-12-12 04:23 UTC: README lists the manager login and where documentation lives

- **Developer:** @guerrerj
- **AI tool / model:** Claude Code (claude-opus-5-5)
- **Issue / PR:** StealthStartup-455/elevate#325 / #326
- **Branch:** `docs/325-readme-manager-login`
- **What the agent did:** Added the manager / manager demo login to the README's account table, and one sentence saying documentation lives in `documentation/` instead of a GitHub wiki.
- **Files touched:** `README.md`, this entry.
- **Decisions and why:** Graders read the README first and won't search, so every login they need is in that one table.
- **Gotchas:** #324 also edits the README's Documentation line (it renames `docs/` to `website/`); the edits are on different sentences of that line, so expect a small conflict for whichever merges second.
- **Open follow-ups:** None.
- **Verification:** The manager login exists on `dev` (`src/features/auth/mock-users.ts`, `demo-logins.ts`). Docs only change; CI runs lint and build.
