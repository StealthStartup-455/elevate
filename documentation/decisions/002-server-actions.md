# 002. Server actions instead of a REST API

- **Date:** 2026-10-15 · **Type:** Technical · **Status:** Accepted
- **Decided in:** the first features ([#20](https://github.com/StealthStartup-455/elevate/pull/20)), now the pattern in every feature README

**Context.** Only our own two apps call the backend. No outside system needs an API yet.

**Decision.** Reads run in server components (`queries.ts`); writes are server actions (`actions.ts`) in each feature folder. Route handlers only where a plain URL is needed: `/api/version` for deploy checks and the waiver PDF downloads.

**Why.** Less code than an API plus a client; types flow from the database to the screen; no separate API to version or document.

**Consequences.** Server actions are public URLs, so every action checks the role and gym itself, not only the page that shows it ([#254](https://github.com/StealthStartup-455/elevate/issues/254)). If a partner system ever needs access, add route handlers then. The full list is in [routes.md](../routes.md).
