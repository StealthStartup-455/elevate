# 001. Next.js, Postgres with Prisma, Supabase and Vercel

- **Date:** 2026-10-09 · **Type:** Technical · **Status:** Accepted
- **Decided in:** dev team meeting, Oct 9; options in the private [architecture draft](https://github.com/StealthStartup-455/elevate-docs/blob/40786fcb4749257a21c41c5d7e261ee4dd964238/dev/Unrefined%20-%20Architecture%20.md)

**Context.** Nine people, one term, a desk app and a phone app to build, most of us strongest in TypeScript.

**Decision.** One TypeScript codebase: Next.js (App Router) for both apps and the server, Postgres through Prisma, Supabase for the database and logins, Vercel for hosting, Vitest and Playwright for tests.

**Why.** One language for everyone; schema changes tracked in code so nine people stay in sync; free tiers for a student project; cloud access is a pain point we pitch against a desktop incumbent.

**Consequences.** Free tiers pause and have no backups, so a real gym needs paid plans ([DEPLOYMENT.md](../../DEPLOYMENT.md)). Next.js 16 changes often, so check `node_modules/next/dist/docs/` before relying on older examples.
