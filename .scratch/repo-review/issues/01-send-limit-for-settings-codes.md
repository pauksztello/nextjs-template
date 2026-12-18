# Limit how many codes a signed-in person can be sent

Status: resolved

Report: B1 (first step of K1). Spec: `../spec.md`, "A code, not the session's age".

## Problem

`emailUserCode` (`src/server/auth/user-code.ts`) is the only place a signed-in person's **code** is made, and nothing counts calls. Each new code brings 3 guesses, so a stolen session alone can loop send-and-guess. Better Auth's rate limit covers HTTP only.

## Change

- `emailUserCode(user: { id, email, locale }, type, purpose)` counts sends with `secondaryStorage.increment(`user-codes:${user.id}`, 60 * 60)` and returns `{ error: "tooManyCodes" }` above 10, otherwise `{ codeSent: true }`.
- Delete `emailCode` in `actions.ts` and `sendCurrentEmailCode` in `email-change.ts`; the three send actions call `emailUserCode` directly. The `CodeStart` type stays.
- Move the doc comment of `emailCode` (why a sign-in code) to where it still applies; it goes for good in issue 03.
- Reword the header comment of `email-change.ts`, which names `sendCurrentEmailCode`.
- `EmailCode.tooManyCodes` in `en.json` and `pl.json`: "Try again later" instead of "in a minute". The sign-in form's 429 shares this text.
- `src/test/email-change.test.ts` imports `sendCurrentEmailCode`; switch it to `emailUserCode`.

## Done when

- A test sends 11 codes for one account within the hour and the 11th answers `tooManyCodes`, with no email sent.
- The report's PROBE 1 (90 wrong guesses, pasted under B1) no longer gets 90 `wrongCode` answers.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in 3fcf6fb.
