# Confirm deleting the account and disconnecting Google with a code checked in place

Status: resolved
Blocked by: 02

Report: K1 step 3, B3, O5 (dialog text). Spec: `../spec.md`, "A code, not the session's age".

## Change

`src/server/auth/user-code.ts`:

- `emailUserCode(user, purpose)` always makes an `email-verification` code (drop the `type` parameter).
- New `confirmUserCode(user, code)`: `auth.api.verifyEmailOTP({ body: { email: user.email, otp: code } })`, mapped through `codeErrorFor`. It creates no session.

`src/server/auth/actions.ts`:

- `deleteAccountWithCode`: `confirmUserCode`, then `auth.api.deleteUser` with the request's own headers.
- `disconnectGoogle` always sends a code. `disconnectGoogleWithCode`: `confirmUserCode`, then unlink.
- Delete `signInAgain`, the `notFresh` result of `unlinkGoogle` and its catch.

Disconnect dialog (`src/components/settings/`, the Google sign-in method row): it always shows the code step now, as the delete dialog does.

Emails and texts, in `en.json` and `pl.json`:

- A new `CodeEmailPurpose` for disconnecting Google, with its own subject and body. The `sign-in` text ("Enter this code to sign in") would be false for it.
- Drop the sentence "You can connect Google again at any time" from the disconnect dialog's description.

Docs: update the "What was built" paragraph of `docs/research/account-deletion.md` and the comments this makes untrue in `index.ts` and `actions.ts`.

## Accepted consequences

- A code mailed for one settings action also confirms another, and a new code replaces an older pending one.
- `verifyEmailOTP` writes `emailVerified: true` to the user on each confirmation.
- Someone who connected Google a minute ago gets one email to disconnect it.

## Done when

Tests, none of which exist today for delete and disconnect:

- Deleting with the right code deletes; a wrong code answers `wrongCode`; a `sign-in` code does not confirm a deletion.
- Disconnecting with a code leaves exactly one session listed for this browser (the report's leftover-session test under B3, pasted there, passes).
- A code from a delete or disconnect email posted to `/sign-in/email-otp` does not sign in.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in d1aa6d2.
