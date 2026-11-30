# 2026-11-30 12:00 UTC: Remove saved payment information (bank details)

- **Developer:** Agam Kamran
- **AI tool / model:** Claude Code (claude-sonnet-5-5)
- **Issue / PR:** StealthStartup-455/elevate#271 / PR to follow
- **Branch:** `chore/271-remove-bank-details`
- **What the agent did:** Elevate no longer stores payment information. Removed the whole EFT feature (`src/features/eft`, `e2e/eft.spec.ts`): the climber's bank card on the Membership tab, "Monthly payments" and Add bank account on the desk's customer page, the POS climber card's bank section and "· EFT on file" on Renewals due. Dropped the `BankAccount` model and added the migration `20261130120000_drop_bank_account`, which drops the table and every saved row. DATABASE.md and the POS README no longer mention it.
- **Files touched:** the EFT feature and its tests (deleted); `desk/customers/[climberId]/page.tsx`, `me/membership/page.tsx`, `pos/{queries,types,actions}.ts`, `ClimberPanel.tsx`, `ClimberSearch.tsx`, `PointOfSale.tsx`, `prisma/schema.prisma`, `prisma/DATABASE.md`, `pos/README.md`.
- **Decisions:** dropped the table, not just the UI (the developer's call), so no bank details stay in any database. The monthly "Renewals due" list stays; it never depended on a bank account. `ClimberPanel` lost its now-unused `onUpdated` prop.
- **Gotchas:** the migration deletes saved bank details for good, including on staging when it deploys. `prisma migrate diff` still reports a `StaffShift` foreign-key difference that is on `dev` already and not from this PR.
- **Open follow-ups:** none.
- **Verification:** lint and `tsc` clean; `npm test` 496 passed; `npm run test:db` 154 passed; build passes; Playwright pos, release-fixes, revoke-membership, desk-climber-panel, smoke, climber-details: 28 passed. Full suite not run.
