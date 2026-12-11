# 012. Our team moves the gym's data

- **Date:** 2026-10-16 · **Type:** Business · **Status:** Accepted
- **Decided in:** dev chat after the Redpoint demo; [#40](https://github.com/StealthStartup-455/elevate/issues/40), [#204](https://github.com/StealthStartup-455/elevate/issues/204)

**Context.** Fear of losing members' records is the main reason gyms don't switch (INS-007). A competitor's done-for-you onboarding has a waitlist of months.

**Decision.** We do the migration for the gym: inventory their data, run the Rock Gym Pro import as a dry run, check every record with them, switch when the gym is closed, and support staff afterwards. The import is an internal tool, not a feature gyms run themselves.

**Why.** It removes the biggest barrier to switching, and onboarding without a waitlist is something we can offer that a busy competitor can't.

**Consequences.** It doesn't scale past a handful of gyms by hand, so the import checker must get better with each one. The import is untested on a real gym's export.
