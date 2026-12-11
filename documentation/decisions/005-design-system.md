# 005. One design system, enforced by lint

- **Date:** 2026-10-15 · **Type:** Technical · **Status:** Accepted
- **Decided in:** [#19](https://github.com/StealthStartup-455/elevate/pull/19) (style guide, MUI theme and design tokens)

**Context.** Nine people, many using AI agents, building screens in parallel would drift apart in color, size and spacing.

**Decision.** MUI owns components and text, Tailwind only lays things out, and every value comes from `tokens.ts`. `npm run lint` rejects raw colors and sizes. Rules are in [STYLE_GUIDE.md](../../STYLE_GUIDE.md).

**Why.** Consistency without review effort: the linter catches what reviewers miss.

**Consequences.** New tokens or text styles need the team's approval and a STYLE_GUIDE update in the same pull request.
