# Routes

What the app serves today. The lists below are generated from `src/app/` and the server action files by `npm run docs`; CI fails if they fall behind the code, so they are always current. How each area works is in its feature README.

## How to read this

- **Area** says who can open it. `src/proxy.ts` sends anyone not signed in to `/login`; `/desk` needs a staff login (desk, manager or owner), `/me` a climber login. Some desk pages and actions are manager or owner only (metrics, settings, hours, events, class types, waiver wording, revoking memberships); each checks the role itself.
- **Route handlers** are the only plain HTTP endpoints. There is no REST API: the app's reads happen in server components, and its writes are **server actions** ([decision 002](decisions/002-server-actions.md)).
- **Server actions** are called from forms and buttons, not by URL. Any action that reads or changes a gym's data checks who is signed in and which gym they belong to first, since an action can be called directly.
- `/demo` and `/demo-phone` show the app inside a device frame for presentations. `/style-guide` is the live reference for the design system.

<!-- generated:start (npm run docs) -->
### Pages (37)

| URL | Area | File |
|---|---|---|
| `/` | Public | `src/app/page.tsx` |
| `/demo-phone/[[...path]]` | Public | `src/app/demo-phone/[[...path]]/page.tsx` |
| `/demo/[[...path]]` | Public | `src/app/demo/[[...path]]/page.tsx` |
| `/desk` | Staff (desk) | `src/app/desk/page.tsx` |
| `/desk/customers` | Staff (desk) | `src/app/desk/customers/page.tsx` |
| `/desk/customers/[climberId]` | Staff (desk) | `src/app/desk/customers/[climberId]/page.tsx` |
| `/desk/customers/[climberId]/waiver` | Staff (desk) | `src/app/desk/customers/[climberId]/waiver/page.tsx` |
| `/desk/customers/new` | Staff (desk) | `src/app/desk/customers/new/page.tsx` |
| `/desk/events/announcements` | Staff (desk) | `src/app/desk/events/announcements/page.tsx` |
| `/desk/events/calendar` | Staff (desk) | `src/app/desk/events/calendar/page.tsx` |
| `/desk/events/class-types` | Staff (desk) | `src/app/desk/events/class-types/page.tsx` |
| `/desk/events/classes` | Staff (desk) | `src/app/desk/events/classes/page.tsx` |
| `/desk/events/hours` | Staff (desk) | `src/app/desk/events/hours/page.tsx` |
| `/desk/events/set-changes` | Staff (desk) | `src/app/desk/events/set-changes/page.tsx` |
| `/desk/metrics` | Staff (desk) | `src/app/desk/metrics/page.tsx` |
| `/desk/pos` | Staff (desk) | `src/app/desk/pos/page.tsx` |
| `/desk/settings` | Staff (desk) | `src/app/desk/settings/page.tsx` |
| `/desk/waivers` | Staff (desk) | `src/app/desk/waivers/page.tsx` |
| `/desk/waivers/[waiverId]` | Staff (desk) | `src/app/desk/waivers/[waiverId]/page.tsx` |
| `/desk/waivers/edit` | Staff (desk) | `src/app/desk/waivers/edit/page.tsx` |
| `/gym/signup` | Public | `src/app/gym/signup/page.tsx` |
| `/join` | Public | `src/app/join/page.tsx` |
| `/login` | Public | `src/app/login/page.tsx` |
| `/me` | Climber | `src/app/me/page.tsx` |
| `/me/check-in` | Climber | `src/app/me/check-in/page.tsx` |
| `/me/classes` | Climber | `src/app/me/classes/page.tsx` |
| `/me/explore` | Climber | `src/app/me/explore/page.tsx` |
| `/me/membership` | Climber | `src/app/me/membership/page.tsx` |
| `/me/profile` | Climber | `src/app/me/profile/page.tsx` |
| `/me/register` | Climber | `src/app/me/register/page.tsx` |
| `/me/settings` | Climber | `src/app/me/settings/page.tsx` |
| `/me/stats` | Climber | `src/app/me/stats/page.tsx` |
| `/me/waiver` | Climber | `src/app/me/waiver/page.tsx` |
| `/me/waiver/[waiverId]` | Climber | `src/app/me/waiver/[waiverId]/page.tsx` |
| `/signup` | Public | `src/app/signup/page.tsx` |
| `/staff-only` | Public | `src/app/staff-only/page.tsx` |
| `/style-guide` | Public | `src/app/style-guide/page.tsx` |

### Route handlers (3)

| URL | Methods | File |
|---|---|---|
| `/api/version` | GET | `src/app/api/version/route.ts` |
| `/desk/waivers/[waiverId]/pdf` | GET | `src/app/desk/waivers/[waiverId]/pdf/route.ts` |
| `/me/waiver/[waiverId]/pdf` | GET | `src/app/me/waiver/[waiverId]/pdf/route.ts` |

### Server actions (53, in 12 files)

| File | Actions |
|---|---|
| `src/features/auth/actions.ts` | `login`, `signUpCustomer`, `completeCustomerProfile`, `logout` |
| `src/features/check-ins/actions.ts` | `recordScan`, `myCheckIn`, `scanBarcode`, `waitingDeskScans`, `finishDeskScan`, `getDeskClimberPanel` |
| `src/features/climbers/actions.ts` | `joinAsCustomer`, `createClimberAtDesk`, `updateClimber`, `giveDayPass`, `checkInClimber`, `findClimbersToCheckIn`, `removeClimber` |
| `src/features/climbers/profile-actions.ts` | `updateAccountProfile`, `saveCustomerNotes`, `saveCustomerEmergencyContact` |
| `src/features/events/actions.ts` | `signUpForClass`, `cancelClassBooking`, `saveOpeningHours`, `addSpecialHours`, `removeSpecialHours`, `addEvent`, `addSetChange`, `addClassType`, `updateClassType`, `addClass`, `findClassAttendeeCandidates`, `addClassAttendee`, `removeClassAttendee`, `cancelCalendarItem` |
| `src/features/gyms/actions.ts` | `signUpGym`, `searchGyms`, `joinGym`, `openJoinedGym`, `switchGym` |
| `src/features/gyms/branding-actions.ts` | `saveGymLogo` |
| `src/features/labels/actions.ts` | `labelsToPick`, `createLabel`, `setClimberLabel` |
| `src/features/metrics/actions.ts` | `recordCheckInGaveUp` |
| `src/features/pos/actions.ts` | `recordSale`, `voidSale`, `revokeMembership`, `findPosClimbers`, `getPosClimber` |
| `src/features/purchase/actions.ts` | `buyOnline` |
| `src/features/waivers/actions.ts` | `submitWaiver`, `publishWaiver`, `readDeskWaiver` |
<!-- generated:end -->
