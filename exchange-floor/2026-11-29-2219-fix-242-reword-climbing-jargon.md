# 2026-11-29 22:19 UTC: "Set changes" now read "Wall resets"

- **Developer:** SethMess
- **AI tool / model:** Claude Code (claude-opus-5-5)
- **Issue / PR:** StealthStartup-455/elevate#242
- **Branch:** `fix/242-reword-climbing-jargon`
- **What the agent did:**
  - Every screen that said "set change(s)" now says "wall reset(s)": the desk tab, its Add, Plan, Save, Cancel and Keep buttons, the Calendar tab's card, day list and month legend, and the climber's dashboard card.
  - "Routes" became "climbs" in reset wording ("New climbs open", "New climbs since Oct 30"), since bouldering walls have problems, not routes. The climber card has one line under its heading: "Old climbs come down, new ones go up."
  - "Closed for setting" on the climber dashboard is now "Closed for a reset"; the "Setting" staff shift reads "Route setting".
  - Desk calendar: words instead of letters where there's room. Timeline blocks say "Class · 6 – 7 PM", "Wall reset · …" instead of a bare letter, and month days on wider screens show "1 wall reset" without the letter. Phones keep the letters (C, E, R, H) and their legend, since a 7-column grid has no room for words; Closed keeps its ✕ everywhere.
- **Files touched:** `src/features/events/components/SetChanges.tsx`, `components/desk/{AddCalendarItem,CancelCalendarItem,DeskCalendar,DeskMonthView,DayTimeline,EventsTabs}.tsx`, `src/features/events/{queries,validate,schedule}.ts`, `src/app/style-guide/climber.tsx`, `src/features/events/README.md`, `e2e/calendar.spec.ts`.
- **Decisions and why:** Only words people see changed. The code, the `SetChange` table, `ShiftKind.SETTING` and the `/desk/events/set-changes` address keep their names, so nothing needs a migration and old links still work. "Belay", "lead" and "punch card" stay: staff and climbers at the trial used them without trouble. The tagline is kept short and plain rather than a beginner explainer.
- **Gotchas:** New UI text about resets should say "wall reset" and "climbs", not "set change" or "routes"; the events README says so. Seeded reset notes are gym-written text, but the Cave's "New circuit, V0 to V6" became "New climbs, V0 to V6" (seed, style guide and `e2e/calendar.spec.ts`) so the demo doesn't use "circuit"; "New lead routes, 5.8 to 5.12" stays, as routes is right for lead. The Add dialog's note example is "New beginner climbs, V0 to V3".
- **Open follow-ups:** #275: show wall resets on the climber Classes → Calendar view too (today they only show on the Home card).
- **Verification:** `npm run lint` clean; `npx tsc --noEmit` clean; `npm test` 502 passed; `npm run build` passes; `npx playwright test e2e/calendar.spec.ts e2e/accessibility.spec.ts e2e/navigation.spec.ts` 23 passed on a fresh seed, and calendar + navigation 11 passed again after the climbs/letters change. Checked the calendar at desktop and phone widths and the climber card.
