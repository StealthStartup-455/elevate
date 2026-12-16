# 2026-12-16 23:30 UTC: Open a class from the desk calendar and edit its attendees

- **Developer:** @agamkamran02
- **AI tool / model:** Claude Code (claude-sonnet-5-5)
- **Issue / PR:** StealthStartup-455/elevate#267
- **Branch:** `feature/267-calendar-class-attendees`
- **What the agent did:**
  - Added **Open class** to every class on the desk calendar's day view (timeline block and details). It opens a dialog (`ClassAttendees.tsx`) with places taken, who is signed up (each with **Remove**), and **Add attendee**: a search of the gym's climbers with an Add button, "Signed up" for anyone already in, and a disabled Add (with a reason) when the class is full.
  - New staff actions in `events/actions.ts`: `findClassAttendeeCandidates`, `addClassAttendee`, `removeClassAttendee`. Remove sets `ClassBooking.canceledAt`; nothing is deleted.
  - Moved the climber sign-up rules into one `takePlace` helper that both the climber's `signUpForClass` and staff's `addClassAttendee` use, so capacity (row lock), no repeats and re-taking a canceled place behave the same.
- **Files touched:** `src/features/events/{actions.ts,actions.db.test.ts,README.md}`, `src/features/events/components/desk/{ClassAttendees.tsx,DayTimeline.tsx,DeskMonthView.tsx}`, `e2e/calendar.spec.ts`, `documentation/{logs,routes}.md` (generated), `CHANGELOG.md`.
- **Decisions and why:**
  - Desk staff and managers can both add and remove (the issue's suggestion, confirmed by the developer): signing someone into a class is front desk work. Editing the class itself stays out of scope.
  - Staff may add someone to a class that has already started (to correct who was there); climbers still can't. A canceled class takes nobody, and its list has no Remove buttons.
  - Adding checks the climber is at the staff member's gym, and the class lookup is by gym, so nothing crosses gyms.
  - The timeline block was one link; it is now a wrapper holding the link and the button, so the button is not nested inside a link.
- **Gotchas:** The list in the dialog is the calendar page's own data, which refreshes after each action (`revalidatePath("/desk/events", "layout")`). Party and group bookings (#199) are not handled. Typed names never go in logs; events carry ids only (`class_attendee_added`, `class_attendee_removed`, `class_attendee_refused`).
- **Open follow-ups:** None for the issue.
- **Verification:** `npx tsc --noEmit` and `npm run lint` clean; `npx vitest run` 749 passed, 2 todo; `npm run test:db` 202 passed (8 new for attendees); `npm run build` passed; Playwright against `next start`: `calendar.spec.ts` 9 passed including the new add/remove test. Timeline button and dialog checked on a phone-width screen in dark mode.
