# 006. Protected branches, issue numbered branches and the Exchange Floor

- **Date:** 2026-10-09 · **Type:** Technical · **Status:** Accepted
- **Decided in:** dev team discussion, Oct 9 to 11 ([#4](https://github.com/StealthStartup-455/elevate/pull/4), [#6](https://github.com/StealthStartup-455/elevate/pull/6), [#10](https://github.com/StealthStartup-455/elevate/pull/10)); one file per entry from [#102](https://github.com/StealthStartup-455/elevate/issues/102)

**Context.** Eight developers, most using AI agents that push freely. One bad push to `main` could break everyone's work.

**Decision.** `dev`, `release` and `main` are protected; work happens on `<type>/<issue>-<description>` branches through reviewed pull requests; hooks, CI and rulesets enforce it. Every AI-assisted change adds an Exchange Floor entry so agents don't repeat or undo each other's work.

**Why.** Rules that are enforced, not remembered.

**Consequences.** Every task needs an issue first. Details in [CONTRIBUTING.md](../../CONTRIBUTING.md) and [AGENTS.md](../../AGENTS.md).
