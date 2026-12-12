# Decisions

Why Elevate is the way it is. One short record per decision, business or technical, so anyone can see what was decided, when, and on what evidence.

## Adding a record

1. Copy the shape below into `NNN-short-name.md`, using the next number.
2. Link where it was decided: a meeting note in [meetings/](../meetings/README.md), an issue or a pull request.
3. Cite the evidence. Evidence that names gyms or people stays in the private elevate-docs repo; link to it, don't copy it.
4. Add it to the list below, and update [business.md](../business.md) or [architecture.md](../architecture.md) if it changes them.
5. Never rewrite an old decision. When one changes, mark it **Replaced by NNN** and add a new record.

```markdown
# NNN. Title

- **Date:** YYYY-MM-DD · **Type:** Business or Technical · **Status:** Proposed, Accepted or Replaced by NNN
- **Decided in:** meeting, issue or PR

**Context.** What problem or question we faced.
**Decision.** What we chose.
**Why.** The evidence and reasoning.
**Consequences.** What it costs, what it rules out, when to revisit.
```

## Technical

| # | Decision | Status |
|---|---|---|
| [001](001-stack.md) | Next.js, Postgres with Prisma, Supabase and Vercel | Accepted |
| [002](002-server-actions.md) | Server actions instead of a REST API | Accepted |
| [003](003-one-database-many-gyms.md) | One database for every gym, scoped by gym | Accepted |
| [004](004-own-waiver-tool.md) | Build our own waiver tool | Accepted |
| [005](005-design-system.md) | One design system, enforced by lint | Accepted |
| [006](006-git-workflow.md) | Protected branches, issue numbered branches and the Exchange Floor | Accepted |

## Business

| # | Decision | Status |
|---|---|---|
| [007](007-front-desk-not-retention.md) | Fix the front desk first, not member retention | Accepted |
| [008](008-first-customers.md) | First customers: new gyms and gyms with a specific problem | Accepted |
| [009](009-pricing.md) | Flat price per location, three plans | Proposed |
| [010](010-pitch-to-the-owner.md) | Pitch to the owner, on desk time | Proposed |
| [011](011-pilot.md) | A free 90 day pilot that ends in a paid decision | Accepted |
| [012](012-we-migrate-the-data.md) | Our team moves the gym's data | Accepted |
