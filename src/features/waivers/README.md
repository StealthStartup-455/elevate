# waivers

Elevate's own waiver tool (#35). Climbers sign the gym's waiver on `/me/waiver`; later, existing waivers are imported, matched to climbers and checked for duplicates. Wrong matches are a legal risk, so test this well.

**Owner:** @Khanh150104

## What's here

- `queries.ts`: what other features call. `getCurrentWaiverTemplate()`, `getWaiverStatus(climberId)`, `getSignedWaiver(id)`. For the desk (#147), which only sees its own gym: `getStaffWaiverPanel(climberId)` (status, signed date, wording version, waiver id) and `getSignedWaiverForStaff(id)`.
- `actions.ts`: `submitWaiver`, the signing form's server action, and `publishWaiver`, the desk editor's (#110): it adds the next version (`v2`) and points `Gym.waiverVersion` at it, so every climber signs again.
- `wording.ts`: the editor's rules (`parseWaiverWording`, `nextVersion`). `access.ts` `canEditWaiver()`: managers and owners only (#254; the demo `manager` login shows it in the demo).
- The desk's `/desk/waivers` lists every version and its signatures (`getStaffWaiverWording`); `/desk/waivers/edit` is the editor (`components/WaiverEditor.tsx`).
- `validate.ts`, `hash.ts`, `access.ts`: the form rules, the wording's fingerprint, and who may act for a climber.
- `components/WaiverForm.tsx`: the signing form. `components/SignedWaiverDetails.tsx`: the signed waiver as read, shared by the climber's page (`/me/waiver/[id]`) and the desk's (`/desk/waivers/[id]`).
- `pdf.ts`: a signed waiver as a PDF (#111), built on download from the saved record, so no file is stored. Downloaded from `/me/waiver/[id]/pdf` (the climber) and `/desk/waivers/[id]/pdf` (staff, own gym only).
- `sample-waiver.ts`: placeholder wording for the seed. Not a legal document.

## Rules

- A gym's wording (`WaiverTemplate`) is never edited once published. New wording is a new version, and `Gym.waiverVersion` points at it.
- A signed `Waiver` is never edited or deleted. It saves the template, its hash, the signer, the signature, the login, IP and user agent.
- Signing also saves the supplied emergency contact on the customer profile in the same transaction. Signing for a customer record owned by the verified login updates that login's gym records, even if the signer also has a staff role; staff-assisted signing for another account changes only the customer record in the signing gym. `getWaiverEmergencyContact` authorizes the caller and reads only contact fields to prefill subsequent forms. Existing signed contacts remain snapshots, unaffected by later account or staff edits.
- Under 19 (`ADULT_AGE`), a parent or guardian signs.
- A waiver running out within a week (`WAIVER_WARNING_DAYS`, in the gym's time zone) can be renewed early (#198). `getWaiverStatus` and `getStaffWaiverPanel` give `expiresWhen` ("Friday", from `check-ins/day.ts` `waiverExpiresWhen`, the Check-in table's rule). The climber renews it themselves: Home's "Before you climb" card and the Membership tab's waiver card say "Waiver runs out Friday" with **Renew the waiver**, and `/me/waiver` shows the form instead of "all set". Staff see the same warning on the customer page and the climber panel, asking them to have the climber renew on their phone; **Sign here** (the desk sign page, which also shows the form early) is the fallback. A renewal signed in that last week runs a year from the old expiry date, so renewing early loses no days and the date doesn't creep earlier each year; signed any earlier, or after it ran out, it runs a year from the day it's signed (`waiverExpiresOn` in `climbers/status.ts`), so one signature never covers much more than a year. Every query that works out the status loads all of a climber's waivers for this.

## Folder shape

```
features/waivers/
├── actions.ts     # writes (Server Actions)
├── queries.ts     # reads
├── components/    # UI used only by this feature
└── *.test.ts
```

Pages in `src/app/` import from here. Nothing outside this folder talks to its tables directly.
