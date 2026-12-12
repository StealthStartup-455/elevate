# 003. One database for every gym, scoped by gym

- **Date:** 2026-10-16 · **Type:** Technical · **Status:** Accepted
- **Decided in:** [#34](https://github.com/StealthStartup-455/elevate/issues/34) (roles and gym scoped authorization)

**Context.** Elevate is sold to many gyms. Each gym must only ever see its own climbers, sales and waivers.

**Decision.** One Postgres database. Every gym owned row has a `gymId`, and every query and action filters by the signed-in person's gym.

**Why.** One schema and one migration path to maintain; cheap to run; new gyms sign up without new infrastructure (`/gym/signup`).

**Consequences.** A missing gym filter would leak data between gyms, so database tests cover gym scoping. A gym that demands its own database would need a separate deployment.
