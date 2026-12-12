# check-ins

QR/barcode scan capture, the check-in itself, and the green/red status at the desk.

**Owner:** _TBD_

## Folder shape

```
features/check-ins/
├── actions.ts     # writes (Server Actions)
├── queries.ts     # reads
├── components/    # UI used only by this feature
└── *.test.ts
```

Pages in `src/app/` import from here. Nothing outside this folder talks to its tables directly.

## How a scan reaches the desk (#127)

1. The climber taps Simulate scan on `/me`: `recordScan` saves a `QrScan` row for their gym. In demo mode, if nothing is in the way (a valid waiver; a membership, day pass or punch card; not already in), it then **checks them in right away** (#273), with the same rules as the desk (`climbers/check-in.ts` `saveCheckIn`, method `QR`) and the phone says "You're checked in". Anyone else waits for staff, as before. The scan is kept either way, so every desk still hears who came in. Outside demo mode the phone never checks anyone in: every climber has the button and nothing proves they're at the gym, so a tap at home would use a punch. There, the toast says ✓ Ready to check in and staff do it (or the desk camera does, below).
   **The phone's result (#224):** `recordScan` returns what the phone should say (`climber-result.ts`), and the Check in tab asks `myCheckIn` every 4 seconds while it's open, so a scan the phone didn't send (the desk camera reading the barcode on its screen) and staff checking them in or clearing the arrival show there too. It says "You're checked in" only once a `CheckIn` is saved; "Sent to the desk · Waiting for staff" while a ready climber's scan waits; "Can't check you in yet" with each reason, its next step and a link (sign the waiver, get a pass when the gym sells in the app) when `saveCheckIn` would refuse; "The desk closed your scan" when staff cleared it without a check-in. The reasons are worked out on every ask, so they go away once the waiver is signed or a pass bought. A connection failure is a separate warning with **Try again**, and the last result stays on screen.
2. Every open desk page polls `waitingDeskScans` every 2.5 s (`DeskArrivals`, in the desk layout's nav, so Check-in, POS, Customers and the rest all get it). It returns every waiting scan **without taking any**, so every desk sees the same arrivals, and a reload shows them again.
3. Each scan the tab hasn't announced yet gets a toast in the top-right corner (#225): initials (no profile photos yet), name, a `StatusPill` (✓ Checked in at 3:17 p.m. when their scan checked them in, ✓ Already checked in at … for a repeat scan, or ✕ Can't check in yet), the reasons and the next step from `scan-toast.ts`, and **Open check-in**, which opens `/desk?climber=<id>`. It plays a ding (checked in) or a buzz (something missing) once per arrival, and refreshes the page so the day's list shows a new check-in (`scan-sound.ts`, Web Audio, nothing to download). Announced scan ids are kept in `sessionStorage`, so polling and reloads never replay a sound.
4. A toast goes after 10 seconds or with ✕, and pauses while the pointer moves over it or it has keyboard focus. It is not a dialog: it takes no focus, closes nothing and doesn't change the selected climber, so it can show while manual check in, a POS sale or the climber panel is open.
5. Dismissing a toast only hides it. The scan stays in the nav's **Arrivals (N)** list until staff check the climber in (anywhere: `checkInClimber` calls `finishScansForClimber`) or press **Clear** there (`finishDeskScan`). Either sets `takenAt` on that scan and any repeat taps by the same climber, on every desk.
6. A scan nobody deals with expires after `SCAN_TTL_MS` (5 minutes).

The Check in dialog also has a red **POS** button on a picked climber (#237) that opens `/desk/pos?climber=<id>`; it's disabled with a reason when the gym doesn't sell in Elevate. The free day pass stopgap (#62) is in Manual check in; the old scan popup that also offered it is gone.

## The desk's day of check-ins (#168)

`getDeskDay({ date, page })` in `queries.ts` reads one gym day of `CheckIn` rows for the Check-in page, newest first, 25 a page. The pure parts are in `day.ts`.

- **The gym's day, not UTC's.** `gymDayBounds` runs midnight to midnight in `Gym.timeZone` (23 or 25 hours when the clocks change). `startOfGymDay` is built on `endOfGymDay`, so daylight saving is handled in one place.
- **URL values are checked.** A date that isn't real, or is after today, shows today; a page that doesn't exist shows page 1.
- **Badge is the pass that let them in at the time** (`badgeAt`). `CheckIn` doesn't record it, and passes change after the visit: a day pass ends at midnight, the visit may have used the last punch. It reuses `summarizeMembership` and `hasDayPass` at the check-in time, and `badgeFor` follows the order `checkInClimber` uses (membership, day pass, punch card).
- **Waiver and Message are as of now** (`getClimberStatuses`), because that's what the desk acts on. "N visits left" is only shown on the climber's latest visit; older counts aren't kept.
- **Scanned but not checked in (#221).** Today's first page starts with a row for each climber with a waiting scan who isn't checked in (`arrival-rows.ts`, from `waitingDeskScans`). Red, with a stripe and ✕ **Can't check in**, the reasons and the next step, while something stops them; **Resolve** opens their panel. Once it's sorted the row stays, not red, as ✓ **Ready to check in** until staff check them in or clear the arrival. These come from `QrScan`, not `CheckIn`, so they aren't in the count, busyness or punches, and the reasons are worked out on every render. `DeskArrivals` refreshes the page when the waiting scans change (new, resolved or cleared). Unreadable or unknown barcodes stay a red "Can't scan" toast and never get a row.
- **Message order** (`rowMessage`): a waiver problem, the last punch used, a first visit (their first check-in at this gym), then what let them in.

## Seeded check-ins

`npm run db:seed` saves 27 check-ins earlier today (and return visits last week) for busyness climbers, all over 2 hours old so tests can still check people in.

Daily demo attendance is initialized by `demo-day.ts` in demo mode for the fictional `demo-gym` only. Both day and recent-window reads await initialization before querying. Deterministic daily ids and `skipDuplicates` prevent duplicates across concurrent requests. Starting visits are saved once per local day, never shifted on refresh. `MOCK_BUSYNESS_SCENARIO=none` disables new daily visits.

The daily demo also has exactly one Employee pass, one Day pass and one Expired waiver example, created once per gym day alongside ordinary sample visits. Employee pass is a demo-only badge backed by a membership, not a new authorization role. The expired-waiver row is a display fixture; real check-in actions still require a valid waiver. All saved visits, including these fixtures, age out of the recent count after two hours.

## Check in: camera, V number, name or phone (#38)

The desk's **Check in** button (camera icon, `climbers/components/ManualCheckIn.tsx`; it was "Manual check in") opens one dialog. The camera (`BarcodeCamera`, the rear one on an iPad, Code 128 read with `@zxing/browser`, loaded only when the dialog opens) runs above a search box. A barcode it reads is a student ID (`V` and 8 digits, the climber's `studentId`): `findClimbersToCheckIn` looks it up in the staff member's gym. With nothing in the way the dialog checks them in at once and says so (#273); otherwise it goes to that climber's membership and waiver, says what's missing, and staff use **Manually check in** once it's sorted. A name, phone or typed V number never checks anyone in by itself: staff pick from the list. The search box takes a name, phone number or V number, with typos forgiven (`climbers/search.ts`: a V number may have a wrong digit or two swapped). A USB scanner types the ID into the box. The camera needs https (or localhost); without it the box still works. It only turns on in the search step.

## The desk camera, always on (#272)

`DeskCamera` (in the desk layout's nav bar, so on every desk page) keeps the camera on: a small preview with the camera switch, "Scanner on" and **Pause**. It used to float at the bottom left and covered tables and page controls; in the nav it never covers the page (#293). A climber holds their barcode up and the desk scans it, with nobody opening Check in:

- **Same as Simulate scan:** `scanBarcode` (staff only) looks the V number up in the staff member's gym and saves a scan with `saveScan`, so the arrival toast and Arrivals list show it. A climber with nothing in the way is then checked in right away (#273, in any mode: they're at the desk camera), and the toast says "Checked in at …"; anyone else waits for staff. Holding the barcode up again after staff sort out a waiver checks them in. A climber who already has a scan waiting isn't added again (the camera reads the barcode again and again while it is held up), and the same barcode isn't handled twice in 8 seconds.
- **Toasts:** a climber who can check in gets the green toast; one who can't yet (waiver, membership) gets a **yellow** one with their next step and **Open check-in**. A barcode that isn't a student ID, or that nobody here has, gets a **red** "Can't scan" toast with one short line and **Try Manual Check In**, which opens the Check in dialog (`/desk?checkin=<what was read>`) with that text typed in. Red toasts come from `scan-errors.ts`; arrivals still come from the poll.
- **One camera at a time:** the panel stops while any desk dialog is open (Check in has its own camera) and has a Pause button. With no camera, or no permission, it says **Scanner off** (with a ? tip) and the rest of the desk works.
