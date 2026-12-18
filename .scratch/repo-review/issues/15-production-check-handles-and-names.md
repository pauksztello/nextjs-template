# Check production for refused handles and bad names

Status: wontfix
Blocked by: 04

There is no production database yet, and the migration history was started again from one initial migration with no backfills, so there is nothing to check. Accounts start with a handle from `generateUsername`, and names pass `httpBodyKeys` and the profile action.

Report: B12, B2. Needs the owner's go-ahead for a production database connection, so it is not for an unattended agent.

## Why

- The username backfill migration checked only length and uniqueness. `generateUsername` also runs `isAllowedHandle`, which refuses 15 digit groups for any word pair, so about 1 in 600 backfilled accounts may have a **handle** the app's own check calls rude. The migration stays as it ran.
- Until issue 04 lands, `/api/auth/update-user` and sign-up accept a blank first name or a name of any length. Rows written that way stay as they are.

## Do

A read-only script, run once against production:

1. Load every `username` and run `isAllowedHandle` (`src/server/auth/handle-check.ts`) on it. List the ones it refuses.
2. Count users whose `name` is blank after trimming, or whose `name` or `last_name` is over 100 characters.

Report the counts and the affected ids. Change no row. What to do with them (redraw a handle with `generateUsername`, trim a name) is decided after seeing the numbers.

## Done when

The owner has the two lists and has said what to do with each.
