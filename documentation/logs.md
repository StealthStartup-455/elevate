# Logs and errors

The server writes one JSON line per event to standard output (`src/lib/log.ts`). Each line has `level`, `event`, `time`, the build's `version`, and the event's own fields. The full list of events, generated from the code, is at the bottom.

## Finding a log

On Vercel, open the deployment, then **Logs**, and search by `event` or any field. The free plan keeps one hour of runtime logs.

**When someone reports an error,** ask for the error code on the "Something went wrong" page. It is the `digest` of the matching `server_error` line.

**Privacy:** lines carry ids and reason codes only, never names, phone numbers, emails or anything typed into a form. Keep it that way when adding events.

## The events that matter most

| Event | When | Fields |
|---|---|---|
| `server_error` | Any error Next.js catches on the server (`src/instrumentation.ts`) | `path` (no query string), `method`, `routePath`, `routeType`, `errorName`, `errorMessage`, `digest`, `stack` |
| `login_succeeded` / `login_failed` | Log in (Supabase or demo) | `role`, `staffId` or `climberId`; or `reason`: `missing_fields`, `no_account`, a Supabase error code such as `invalid_credentials`, or for the demo login `wrong_password`, `unknown_user` |
| `check_in_saved` / `check_in_refused` | Desk check in | `climberId`, `method`; or `reason`: `waiver_missing`, `waiver_expired`, `membership_none`, `membership_expired`, `membership_paused`, `already_checked_in`, `not_found`, `invalid_id` |
| `scan_saved` / `scan_taken` | Phone scan saved; staff dealt with it at the desk | `climberId`; `waitMs` (from the tap to staff dealing with it), `outcome` (`checked_in` or `closed`) |
| `climber_created` / `climber_updated` | Join, desk add, desk edit | `climberId`, `source`: `self` or `desk` |
| `climber_form_invalid` | A form was sent back with errors | `form`, `fields` (field names only) |
| `waiver_signed` / `waiver_published` / `waiver_pdf_downloaded` | A climber signed; new wording published; a signed waiver downloaded | `climberId` or `gymId`, `version`, `waiverId`, `source` |
| `day_pass_given` / `day_pass_refused` | The desk gave a no charge day pass | `climberId`, `charge`; or `reason` |
| `sale_recorded` / `sale_refused` / `sale_voided` | POS sales | ids and reason codes |
| `perf_db` / `perf_auth` / `perf_action` | Only when `PERF_LOG="true"` (below) | `model` and `operation`, or `where`, or `name`; `ms` |

**Useful during a pilot:** `waitMs` on `scan_taken` (how long a scan waits for staff), and `check_in_refused` by `reason` (which rule turns people away). The manager Metrics page (`/desk/metrics`) shows the same front desk numbers from the database.

## Finding slow requests

Timing logs are off by default (#84). To see where a slow page spends its time:

1. In Vercel, Settings, Environment Variables, add `PERF_LOG` = `true` for Production (the staging project deploys with `--prod`), then redeploy (Actions, Deploy staging, Run workflow).
2. Use the slow screens for a minute.
3. In Vercel, Logs, open a slow request and search `perf_`. Every line that request wrote is grouped under it: `perf_db` per query, `perf_auth` for asking Supabase who is signed in, `perf_action` for the desk's scan check.
4. Compare the request's total time with the sum of the `perf_` lines: if the queries add up to most of it, fix the queries; if not, the time is elsewhere (startup, rendering, the network).
5. Remove `PERF_LOG` and redeploy when done.

Queries on one page can run at the same time, so their times overlap; a query's `ms` includes waiting for a free database connection.

## Every event

Generated from the code by `npm run docs`. To add an event, call `logEvent`, `logWarning` or `logError` with a snake_case name, then run `npm run docs`, and add it to the table above if staff or developers will search for it.

<!-- generated:start (npm run docs) -->
65 events.

| Event | Level | Written in |
|---|---|---|
| `account_profile_failed` | info | `src/features/climbers/profile-actions.ts` |
| `account_profile_invalid` | info | `src/features/climbers/profile-actions.ts` |
| `account_profile_updated` | info | `src/features/climbers/profile-actions.ts` |
| `calendar_item_canceled` | info | `src/features/events/actions.ts` |
| `check_in_attempt_not_saved` | warn | `src/features/metrics/record.ts` |
| `check_in_refused` | info | `src/features/climbers/check-in.ts` |
| `check_in_saved` | info | `src/features/climbers/check-in.ts` |
| `class_added` | info | `src/features/events/actions.ts` |
| `class_attendee_added` | info | `src/features/events/actions.ts` |
| `class_attendee_refused` | info | `src/features/events/actions.ts` |
| `class_attendee_removed` | info | `src/features/events/actions.ts` |
| `class_booked` | info | `src/features/events/actions.ts` |
| `class_booking_canceled` | info | `src/features/events/actions.ts` |
| `class_booking_refused` | info | `src/features/events/actions.ts` |
| `class_type_archived` | info | `src/features/events/actions.ts` |
| `class_type_saved` | info | `src/features/events/actions.ts` |
| `climber_created` | info | `src/features/climbers/actions.ts` |
| `climber_form_invalid` | info | `src/features/climbers/actions.ts` |
| `climber_label_added` | info | `src/features/labels/actions.ts` |
| `climber_label_removed` | info | `src/features/labels/actions.ts` |
| `climber_possible_duplicate` | info | `src/features/climbers/actions.ts` |
| `climber_removed` | info | `src/features/climbers/actions.ts` |
| `climber_updated` | info | `src/features/climbers/actions.ts` |
| `customer_contact_invalid` | info | `src/features/climbers/profile-actions.ts` |
| `customer_contact_updated` | info | `src/features/climbers/profile-actions.ts` |
| `customer_notes_updated` | info | `src/features/climbers/profile-actions.ts` |
| `customer_profile_failed` | info | `src/features/auth/actions.ts` |
| `day_pass_given` | info | `src/features/climbers/actions.ts` |
| `day_pass_refused` | info | `src/features/climbers/actions.ts` |
| `event_added` | info | `src/features/events/actions.ts` |
| `gym_created` | info | `src/features/gyms/actions.ts`, `src/features/gyms/provision.ts` |
| `gym_join_failed` | info | `src/features/gyms/actions.ts` |
| `gym_joined` | info | `src/features/gyms/actions.ts` |
| `gym_logo_changed` | info | `src/features/gyms/branding-actions.ts` |
| `gym_provision_failed` | info | `src/features/gyms/provision.ts` |
| `gym_signup_failed` | info | `src/features/gyms/actions.ts` |
| `label_created` | info | `src/features/labels/actions.ts` |
| `login_failed` | info | `src/features/auth/actions.ts` |
| `login_succeeded` | info | `src/features/auth/actions.ts` |
| `membership_revoke_refused` | info | `src/features/pos/actions.ts` |
| `membership_revoked` | info | `src/features/pos/actions.ts` |
| `opening_hours_saved` | info | `src/features/events/actions.ts` |
| `perf_action` | info | `src/features/check-ins/actions.ts` |
| `perf_auth` | info | `src/features/auth/queries.ts`, `src/proxy.ts` |
| `perf_db` | info | `src/lib/db.ts` |
| `sale_recorded` | info | `src/features/pos/sale.ts` |
| `sale_refused` | info | `src/features/pos/actions.ts`, `src/features/pos/sale.ts`, `src/features/purchase/actions.ts` |
| `sale_replayed` | info | `src/features/pos/sale.ts` |
| `sale_void_refused` | info | `src/features/pos/actions.ts` |
| `sale_voided` | info | `src/features/pos/actions.ts` |
| `scan_climber_missing` | warn | `src/features/check-ins/actions.ts` |
| `scan_finish_failed` | warn | `src/features/climbers/check-in.ts` |
| `scan_saved` | info | `src/features/check-ins/actions.ts` |
| `scan_taken` | info | `src/features/check-ins/actions.ts`, `src/features/climbers/check-in.ts` |
| `server_error` | error | `src/instrumentation.ts` |
| `set_change_added` | info | `src/features/events/actions.ts` |
| `signup_failed` | info | `src/features/auth/actions.ts` |
| `signup_succeeded` | info | `src/features/auth/actions.ts` |
| `special_hours_added` | info | `src/features/events/actions.ts` |
| `special_hours_removed` | info | `src/features/events/actions.ts` |
| `waiver_form_invalid` | info | `src/features/waivers/actions.ts` |
| `waiver_pdf_downloaded` | info | `src/app/desk/waivers/[waiverId]/pdf/route.ts`, `src/app/me/waiver/[waiverId]/pdf/route.ts` |
| `waiver_published` | info | `src/features/waivers/actions.ts` |
| `waiver_signed` | info | `src/features/waivers/actions.ts` |
| `waiver_template_hash_mismatch` | info | `src/features/waivers/actions.ts` |
<!-- generated:end -->
