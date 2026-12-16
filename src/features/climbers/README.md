# climbers

Climber lookup and profiles, plus memberships and incident reports. Memberships, punch cards and day passes are sold on the desk POS (`features/pos`); check-in here uses them, taking a punch from a punch card when there's no membership or day pass.

**Owner:** _TBD_

## Folder shape

```
features/climbers/
├── actions.ts     # writes (Server Actions)
├── queries.ts     # reads
├── components/    # UI used only by this feature
└── *.test.ts
```

Pages in `src/app/` import from here. Nothing outside this folder talks to its tables directly.

## On the climber app

The Check in tab (`/me/check-in`, `features/check-ins/components/CheckInCard.tsx`) shows the check-in barcode, the student ID under it and whether the membership and waiver are in order. Home shows `components/ReadyToClimb.tsx` ("Before you climb") only when the waiver or a pass is missing. The plan itself is on the Membership tab (`features/purchase/components/PlanCard.tsx`).

- A customer may have one `Climber` record per gym. The active one is selected through the `elevate_active_climber` cookie only after `getSessionClimberId()` confirms it belongs to the authenticated user. `/me/explore` is where customers find and join another Elevate gym.
- Account settings (`/me/settings`, the bottom bar's Settings gear tab) update the account's name, phone and emergency contact in every gym record with its authenticated `authUserId`. There is no settings button in the header. Customer logout is available only inside Account settings, not the header or Membership. Signup does not ask for an emergency contact: signing a waiver captures it, and future waiver forms prefill from the saved contact. Once a customer joins a gym, the oldest saved database profile takes precedence over signup metadata for future joins. This is account-level information, not a family-management flow (#274).
- Emergency contacts appear above editable staff notes on the desk customer page and Check-in profile panel. Staff can add or correct contacts, including for desk-created customers, only in their own gym's record. Customer waiver signing updates the contact account-wide; staff-assisted signing updates only the signed customer's gym record. Notes belong only to that gym's customer record, are capped at 5,000 characters, and are read through a separate staff-authorized query, never the shared customer DTO. Editing contacts never changes existing signed waiver snapshots.
- Refreshed desk profiles supply the latest saved contacts and notes; only active contact edits and unsaved notes remain local drafts. Cancelling contact editing starts the next edit from current server values. Account-settings reads do not depend on complete gym-join data, so legacy accounts can save and reload these fields while still needing profile completion before joining a gym.
- `ClimberBarcode` draws the climber's student ID (`V` and 8 digits, #38) as a Code 128 barcode. It replaced the QR code. It is the same in every mode and never changes. The bars come from `code128.ts` (`jsbarcode`); the desk's Check in dialog reads it with the camera (`BarcodeCamera` in features/check-ins, `@zxing/browser`), or finds it by typing a V number, name or phone number. Check-in on the phone still goes through "Simulate scan".
- A climber may have a `studentId`, unique per gym when set (#245). It is an optional field on customer signup and in the desk's add and edit forms; a filled one must be a V and 8 digits (`student-id.ts` holds the format). No ID is stored as `null`: no barcode on the climber's Check in tab, and the desk finds them by name or phone. The seed has one such climber, Riley Outsider. Climbers from before it existed got `V9xxxxxxx` placeholders in the migration; staff can correct them on the climber's page.

## Demo login names (#128)

Every climber has a stored `username` (the demo login; the password is the same), set when they are created and never changed by a name edit. `username.ts` builds it: `first.last` in lowercase ASCII (accents and punctuation removed: Zoë Lefèvre is `zoe.lefevre`), with 2, 3, ... added when someone in the gym has it (`riley.haverford2`). `new-username.ts` picks the next free one in the database; `createWithUsername` retries if two people are added at once, and `joinGym` uses `nextUsername` inside its gym lock. Unique per gym (`@@unique([gymId, username])`). Demo accounts keep their `demo-` name. A row with no stored username (made outside the app) still logs in by its name.

The demo login also takes the climber's email (password: the same email), but only when exactly one climber in the gym has it. Home (`/me`) and the registration screen show "Your demo login" in demo mode. Real sign-in (#26) will replace all of this.

## Removing a climber (#288)

Any desk staff can delete a climber from their page under Customers, after an "are you sure" (`components/RemoveClimber.tsx`, `removeClimber` in `actions.ts`). It is permanent: their waivers, passes, check-ins, class bookings, labels, waiting scans and sales go with them, so past sales totals change. Their login and the check-in metric rows (ids only) stay. A new table that points at `Climber` must be added to `removeClimber`.

## Possible duplicate climbers (#129)

Before Add climber (`createClimberAtDesk`) saves, `findPossibleDuplicates` in `queries.ts` looks for someone who may already be them. A match returns `status: "duplicate"` without saving, and `ClimberForm` shows a warning and turns the submit button into "Add anyway", which sends `confirmDuplicate` back.

- **Desk:** the same phone, or the same name and birthday (names ignore case). Staff see who matched, with phone and birthday, and can open them. A family sharing one phone matches too, which is why staff can still add.
- **Legacy `joinAsCustomer`:** the same name and either the phone or the birthday, and the warning names nobody. `/join` now redirects to `/signup`, so this action no longer handles public registration. Duplicate warnings during `joinGym` are tracked in #234; never automatically link an account to an existing record based on matching personal details.
- The desk's confirm value is the matched ids, so a form changed to match someone else warns again.
- Manual check in shows each climber's birthday beside their phone, so same-name climbers can be told apart. The Customers list already has a Born column.
