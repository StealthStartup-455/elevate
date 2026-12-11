# 004. Build our own waiver tool

- **Date:** 2026-10-28 · **Type:** Technical · **Status:** Accepted
- **Decided in:** [#58](https://github.com/StealthStartup-455/elevate/issues/58) (no suitable open source provider), then [#35](https://github.com/StealthStartup-455/elevate/issues/35)

**Context.** Gyms either use a waiver built into their system, which staff find slow, or pay for a separate service like Smartwaiver ([evidence](https://github.com/StealthStartup-455/elevate-docs/blob/main/MarketResearch/discovery/insights)). We found no open source waiver tool to build on.

**Decision.** Climbers sign the gym's own wording on their phone before they arrive; managers publish new versions; each signature keeps a hash of the exact text signed and can be downloaded as a PDF.

**Why.** Waiver status is half of "can this person climb?", so it belongs in the same record as the membership. A paid service would add cost the gym already compares against today's bill.

**Consequences.** Waivers are legal records: keep versions immutable, keep tests strong, and get a legal review before a real gym relies on them.
