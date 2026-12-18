# Turn off Better Auth's freshness check and close the HTTP paths it guarded

Status: resolved
Blocked by: 01

Report: K1 step 2, W1. Spec: `../spec.md`, "A code, not the session's age".

## Change

In `src/server/auth/index.ts`:

- `session: { freshAge: 0 }`, with a one-line comment pointing to ADR 0007.
- Add to `disabledPaths`: `/unlink-account`, `/list-sessions`, `/email-otp/verify-email`. `auth.api` calls skip `disabledPaths`.
- `hooks.before` already refuses `/email-otp/send-verification-otp` for any type but `sign-in`, and `src/test/email-change.test.ts` has a test for it. Add `/email-otp/check-verification-otp` to the same check, so a settings code can't be tested over HTTP either.
- Update the comment above `disabledPaths`.

In `src/server/auth/sessions.ts`: use `auth.api.listSessions({ headers })` in place of `internalAdapter.listSessions` and drop the cast if the types allow. `getSession` is still needed for the current session's id.

Keep the day-old-session test (`src/test/sessions.test.ts:102-118`): it becomes the guard that `freshAge` stays 0. Only its comment changes.

Write `docs/adr/0007-a-code-gates-sensitive-settings-actions.md` in the style of the existing ADRs: the decision, the options considered (keep the default and sign in again; a short `freshAge`), and the consequences (a later Better Auth endpoint gated on freshness is open by default; the three HTTP paths must stay closed).

## Prove first

The `check-verification-otp` restriction was read from Better Auth's route list, not run. Before relying on it, a test in `src/test` must show, over HTTP through `auth.handler`:

- `check-verification-otp` with type `email-verification` is refused, and with `sign-in` still works.
- `/unlink-account`, `/list-sessions` and `/email-otp/verify-email` answer 404.
- `auth.api.listSessions` works on a two-day-old session.

If the hook cannot see `body.type` on that path, stop and report instead of working around it.

## Done when

Those tests pass, along with `bun run test`, `bun lint` and `bun run build`.

## Comments

Resolved on `settings-code-send-limit` in 77f990d.
