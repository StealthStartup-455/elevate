# Architecture

One Next.js application serves two apps, the **desk** for gym staff and the **climber app**, from one codebase and one database. Why we chose this stack: [decision 001](decisions/001-stack.md).

```mermaid
flowchart LR
  desk["Desk app<br/>staff, tablet or laptop"] --> app
  climber["Climber app<br/>phone"] --> app
  subgraph vercel["Vercel"]
    app["Next.js app<br/>pages, server actions,<br/>3 route handlers"]
  end
  app -- "Prisma" --> db[("Postgres<br/>Supabase, Canada")]
  app -- "sign in" --> auth["Supabase Auth"]
  app -- "JSON log lines" --> logs["Vercel logs"]
  site["Product page<br/>static website/, own Vercel project"]
```

## Frontend

- **Next.js App Router, React Server Components.** Pages render on the server and read data directly; client components are used only where a screen needs interaction (the scanner, the check in dialog, the cart).
- **Two areas:** `/desk/*` for staff and `/me/*` for climbers. Public pages are `/`, `/login`, `/signup`, `/join`, `/gym/signup`. The full list is in [routes.md](routes.md).
- **UI:** MUI owns components and all text; Tailwind is for layout only; every color and size comes from `src/components/ui/theme/tokens.ts` ([STYLE_GUIDE.md](../STYLE_GUIDE.md), [decision 005](decisions/005-design-system.md)).
- **Live updates by polling, not websockets:** the desk asks for new phone scans every 2.5 seconds; the climber's check in tab checks every 4 seconds, so a scan or check in at the desk shows on their phone.

## Backend

- **Server actions, not a REST API** ([decision 002](decisions/002-server-actions.md)). Each feature's writes are server actions in `src/features/<feature>/actions.ts`; reads are plain functions in `queries.ts` called from pages. The only HTTP endpoints are `/api/version` (which build is live) and the two waiver PDF downloads.
- **Feature folders.** Each feature in `src/features/` owns its tables, actions, queries, components and tests, and has a README. Pages in `src/app/` stay thin and import from features.
- **Access control in two layers:**
  1. `src/proxy.ts` sends anyone not signed in to `/login`, and climbers away from `/desk`.
  2. Every action and query checks the role itself (`src/features/auth/staff.ts`), because a server action is a public URL. Roles are `DESK`, `MANAGER` and `OWNER`; managers and owners alone can revoke memberships, edit hours, events, class types and waiver wording, see metrics and change settings.
- **Logins:** Supabase Auth in production. Staging runs a demo login (a cookie, `DEMO_MODE="true"`) that production switches off (`src/features/auth/demo-mode.ts`).

## Data

- **Postgres on Supabase**, reached through **Prisma 7** (`src/lib/db.ts`). The schema is `prisma/schema.prisma` (22 tables); changes are migrations in `prisma/migrations/`, and CI fails if they don't match the schema.
- **One database for every gym** ([decision 003](decisions/003-one-database-many-gyms.md)). Every gym-owned row has a `gymId`, and every query filters by the signed-in person's gym.
- **Main tables:** `Gym`, `Staff`, `Climber`, `Pass` (memberships, day passes, punch cards), `WaiverTemplate` and `Waiver`, `CheckIn`, `CheckInAttempt`, `QrScan`, `Product`, `Sale` and `SaleLine`, the calendar (`OpeningHours`, `SpecialHours`, `GymEvent`, `SetChange`, `ClassType`, `GymClass`, `ClassBooking`), labels, and staff shifts.
- **No card data.** The POS records what was sold and how it was paid; payment happens on the gym's own card machine.

## Hosting and delivery

| Piece | Where | Details |
|---|---|---|
| App, staging | Vercel, deployed by GitHub Actions on every merge to `dev` | [DEPLOYMENT.md](../DEPLOYMENT.md) |
| Database | Supabase, Canada (Central), one project per environment | Free tier: pauses after a week idle |
| Product page | Static `website/`, its own Vercel project | [DEPLOYMENT.md](../DEPLOYMENT.md#product-page-deployment) |
| CI | GitHub Actions: lint, unit tests, build, migration checks, database tests, end to end tests, `docs:check` | `.github/workflows/ci.yml` |
| Logs | JSON lines to Vercel's logs, ids and reason codes only | [logs.md](logs.md) |

Production for a real gym is not set up yet; it needs paid Vercel and Supabase plans and real sign-in only.
