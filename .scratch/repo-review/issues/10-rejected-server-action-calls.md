# A Server Action call that rejects shows the toast and unlocks the field

Status: resolved

Report: B6. Spec: `../spec.md`, "Settings dialog".

## Problem

Actions resolve with `{ ok }` or `{ error }` for what Better Auth refuses, and reject for anything else, as any network call can. Avatar, glyph and photo callers catch that; five callers don't. A rejected `updateProfile` leaves the name or handle field read-only for good (with the handle's spinner stuck), and the sign-out paths inside a transition fall to Next's error screen.

## Change

The rule, said once in the doc comment above `updateProfile` in `src/server/auth/actions.ts`: an action rejects for anything that isn't Better Auth's, and callers catch.

- `name-field.tsx`, `handle-field.tsx`: `useTransition` in place of hand-kept `pending`, and `.catch(() => ({ ok: false, error: "failed" }) as const)` on the call (`{ ok: false }` is enough for the name). Keep the early returns (`setValue(saved)`, `keepSaved`) outside the transition so they stay urgent. `name-field` gains `handle-field`'s `if (pending) return`.
- `session-row.tsx`: `.catch(() => ({ ok: false }))`.
- `sign-out-confirm-dialog.tsx`: catch and show `signOutFailed`. Put the catch in one place: with it here, `sign-out-other-sessions-button.tsx` needs none of its own.
- `account-menu-items.tsx`: `signOut()` needs a small wrapper that catches and toasts. `AccountMenu` has no `signOutFailed` key: add one in `en.json` and `pl.json`.

No shared helper: the `.catch` is as short as any wrapper's call.

## Done when

In a browser with the network set to Offline:

- Changing the first name or the handle shows the error toast, restores the saved value and leaves the input editable.
- Signing out a session, the other sessions, and from the account menu each show a toast and leave the page in place.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in 1f393c3.
