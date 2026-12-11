# Business

The current state of the business on one page. When a decision changes something here, update this page and add a record in [decisions/](decisions/README.md). The evidence behind it (interviews, trials, research) is in the private [elevate-docs](https://github.com/StealthStartup-455/elevate-docs/tree/main/MarketResearch/discovery) repository.

## The customer

- **Buyer:** the owner or general manager of an independent climbing gym. At non-profit and co-op gyms a board approves, but staff bring the change ([decision 010](decisions/010-pitch-to-the-owner.md)).
- **Daily users:** front desk staff, and climbers on their phones.
- **First customers:** new or recently opened independent gyms choosing software, and established gyms with a specific unresolved problem. Not gyms that are happy with Rock Gym Pro ([decision 008](decisions/008-first-customers.md)).
- **First region:** British Columbia, starting near Victoria.

## The problem

From 13 interviews at 11 BC gyms and three hands on trials with front desk staff:

- **The front desk backs up on first visits and families,** not regulars: waivers, sign up and rentals take the time.
- **Lookup by name fails** on spelling, so staff ask people to spell their name twice.
- **Waivers are painful** where they live inside the gym system rather than a linked tool.
- **Switching is risky:** owners fear losing belay sign-offs, waivers, family links and visit history more than anything else.
- **Member retention was not a pain** owners raised, so we stopped building for it ([decision 007](decisions/007-front-desk-not-retention.md)).

## The value proposition

**Faster check in, more time on the floor.** One record connects sign up, waiver, membership and check in, so staff see straight away whether someone can climb and what to fix if not.

| Evidence so far | Result |
|---|---|
| Timed trial against Rock Gym Pro, one gym | New member: 2:03 in Elevate vs 4:16. Returning member scan: 4 s in both |
| Two sessions with university climbing centre staff | Ease of use rated 9/10 vs about 5/10 for their current system |
| Not yet shown | Time saved at a real gym with real customers, which the first pilot measures ([decision 011](decisions/011-pilot.md)) |

## Pricing

Flat monthly price per location, unlimited staff, onboarding and data migration included ([decision 009](decisions/009-pricing.md)):

| Plan | Price (CAD per location per month) | Adds |
|---|---|---|
| Core | 199 | Check in, member search, registration, waivers |
| Plus | 349 | Hours, events, classes and the calendar, busyness |
| Pro | 529 | POS, memberships, rentals |

Price acceptance is untested: no gym has been asked to pay yet.

## Getting customers

- **Channels:** owner referrals, local demos, and gyms preparing to open. Owners told us they choose software on a peer's recommendation.
- **The offer:** a free 90 day pilot that ends in a paid decision, with success measures agreed up front ([decision 011](decisions/011-pilot.md)).
- **Switching:** our team moves the gym's data and trains staff ([decision 012](decisions/012-we-migrate-the-data.md)).

## Competitors

| Competitor | Position |
|---|---|
| Rock Gym Pro | The incumbent most interviewed gyms use. Content customers; roughly CA$100 to CA$525 a month in our interviews |
| Redpoint HQ | Modern, fast growing, built by Rock Gym Pro's former owners; onboarding waitlist of several months |
| Capitan, Approach, others | Modern replacements with personalised migration |

Our edge to prove: a faster first visit, onboarding without a waitlist, and a local team.

## How we measure success

- **Product:** time to check in, blocked check ins and why, waivers signed before arrival (on `/desk/metrics`).
- **Business:** pilots started, pilots converted to paid, months retained.
