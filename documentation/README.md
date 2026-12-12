# Elevate documentation

Start here. Each page has one job and stays short, so it's easy to find and easy to keep current. The public product site lives in [`website/`](../website/).

## The product and the business

| Page | What it answers |
|---|---|
| [business.md](business.md) | Who we sell to, what problem we solve, pricing, the pilot, competitors, how we measure success |
| [decisions/](decisions/README.md) | Why we chose what we chose, business and technical, with the evidence |
| [meetings/](meetings/README.md) | What each team meeting decided |

## The system

| Page | What it answers |
|---|---|
| [architecture.md](architecture.md) | How the system fits together: frontend, backend, data, hosting |
| [routes.md](routes.md) | Every page, route handler and server action that exists today (generated) |
| [logs.md](logs.md) | Every log event, what it means and how to search for it (generated list) |
| Feature READMEs | How each feature works: `src/features/<feature>/README.md` |

## Working on the code

| Page | What it answers |
|---|---|
| [README.md](../README.md) | Using the demo, and the developer workflow in brief |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | Branches, pull requests, reviews, releases, database changes |
| [DEPLOYMENT.md](../DEPLOYMENT.md) | Environments, hosting, releasing, resetting staging, rolling back |
| [STYLE_GUIDE.md](../STYLE_GUIDE.md) | Colors, type, components and the rules `npm run lint` enforces |
| [AGENTS.md](../AGENTS.md) and [exchange-floor/](../exchange-floor/README.md) | Rules for AI agents, and the log of what each agent did |

## Private evidence

Interview notes, discovery evidence and course deliverables name real gyms and people, so they live in the private [elevate-docs](https://github.com/StealthStartup-455/elevate-docs) repository. Pages here link to them as evidence but never copy names.

## Keeping this current

- **A decision is made** (in a meeting, an issue or a pull request): add a record in `decisions/`, and update `business.md` or `architecture.md` if it changes them.
- **A page, route, server action or log event is added or removed:** run `npm run docs`. CI runs `npm run docs:check` and fails if `routes.md` or `logs.md` is stale.
- **A page grows past about 100 lines:** split it. Long pages go out of date first.
