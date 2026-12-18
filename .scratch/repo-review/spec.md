# Repository review: what we decided

Decided on 2026-12-18, from the findings in `report.md` in this folder. The report has the sketches, the failing tests and the verifier's corrections for each finding id (B1, K1, W2 and so on); this file says which were taken, in what form, and which were declined. Where this file and the report disagree, this file wins.

Words in bold are from `GLOSSARY.md`.

## The repo is Cathoclesia

It is the product, with the Next.js template only as its origin. Template scaffolding is dead code here and goes (issue 13).

## Auth

### A code, not the session's age, gates sensitive settings actions (K1)

- `session: { freshAge: 0 }`. Deleting the account, disconnecting Google and changing the **email address** are each confirmed by a **code** checked in place with `auth.api.verifyEmailOTP`. No second sign-in, so `signInAgain` and its cookie handling go, and so does the leftover **session** (B3).
- `user-code.ts` is the one module for a signed-in person's code: `emailUserCode(user, purpose)` sends, `confirmUserCode(user, code)` checks. `emailCode` and `sendCurrentEmailCode` go.
- All three actions use one code type, `email-verification`. A code mailed for one action also confirms another, and a new code replaces an older pending one. Accepted: all three need the same session and the same **mailbox**.
- Send limit: 10 codes an hour per account, counted in `emailUserCode` with `secondaryStorage.increment`. `EmailCode.tooManyCodes` becomes "Try again later" in both languages (the sign-in form shares it).
- Over HTTP, codes can be sent and checked only with type `sign-in`. Sending is already restricted that way in `hooks.before`, with a test; checking (`/email-otp/check-verification-otp`) is added. `/unlink-account`, `/list-sessions` and `/email-otp/verify-email` join `disabledPaths`. Settings codes are then made and checked only by Server Actions. The checking restriction must be proven by a test: it was read from Better Auth's route list, not run.
- Disconnecting Google always asks for a code. Today's "no code within a day of signing in" shortcut goes, and with it the try-then-fall-back branch.
- The disconnect email gets its own purpose and text in English and Polish, because its code can no longer sign in.
- The disconnect dialog loses "You can connect Google again at any time": ADR 0005 records a case where that is false.
- The reason for `freshAge: 0` is recorded as `docs/adr/0007`, with a one-line comment at the setting. The day-old-session test stays as the guard that it remains 0.

### One rule for what the browser may write over HTTP (K2)

An allow-list per path in the existing `hooks.before`, for requests that carry `ctx.request`: `/update-user` takes `locale` only; `/sign-in/email-otp` takes `email`, `otp`, `locale`. Names, **handle** and **avatar** change only through Server Actions, whose zod schema is the one place their rules live. This replaces B2's per-field validators and the `image` branch of `user.update.before`.

### Google's tokens stay stored

Better Auth writes Google's access and ID tokens to `accounts`. They expire in about an hour, have profile-only scope, and no refresh token is issued. We leave them and say so in the research note. Revisit if offline access is ever requested.

### Other auth items

- `hasGoogleSignIn` becomes a plain query; the cache, tag and two database hooks go (W2).
- The proxy keeps its 307 for signed-in visitors on `/sign-in`. It only shrinks: `browserOrigin()` goes (R1) and the destination is built with `getPathname` (C5).

## Photos (K3)

An **avatar** change deletes only the **photo** it replaced. The folder is swept only when the account is deleted. A lost overlap or failed save leaves an orphan file until then; ADR 0004's second consequence is edited to say so.

## Consent

- Visitors outside the privacy regions get working opt-out switches: `world_none` is swapped for `worldOptOutNoPrompt()` (B4). Analytics stays on by default for them, with no banner.
- The Functionality category goes until a feature reads it (W6).
- Google Analytics is still shut down without a page reload when Measurement is withdrawn (W5 declined). The choice is recorded in the research note's "What we built" paragraph.

## Settings dialog

- Back, and Android's back gesture, still closes settings. "Did this page open it" lives in a module variable, reset on `popstate` (K4 with the verifier's fix). Check in a browser.
- nuqs stays and does every write except the open. `useRedirectError` uses it too (R6).
- A dialog follows the width while open, switching between dialog and drawer, as before (B9: keeping the look was built, then reverted, see issue 09).
- A Server Action call that rejects shows the error toast and unlocks the field (B6).

## Small fixes taken as the report writes them

B5, B10, B11, R2 (test helpers; the `actions.ts` part disappears with K1), R3, R4, R5, U1, S1, S2, S3, S4, S5 (whole emails printed in development, from `sendEmail`), S6, C1, C3 (as `bun add @next/env`, keeping the load in `drizzle.config.ts`), C4, D4, D5.

## Docs

README brought up to date (O1, O2, O8, O9, O10). "What was built" notes in the research files (O3, O5, O6). Stale blocks in `local-databases.md` and `touch-target-sizing.md` replaced by a pointer or a note (O7, O13). One convention line in `issue-tracker.md` for `upstream-issue.md` drafts (O14; the rest of O14 is wrong, `/grill-with-docs` exists).

The glossary is already done: **Handle** and **Code** added, the Avoid lines of **Mailbox** and **Session** reworded (O4, O11, O12).

## Declined

- **W3** as a rewrite: the page-level redirect misses the intercepted modal route and flashes the shell.
- **W4**: nuqs stays.
- **W5**: no reload on withdrawal.
- **W7, S8, S9, X1, and D1 beyond `textarea.tsx`**: shadcn's generated files stay as generated, so later `shadcn add` diffs stay readable. Unused exports inside ui files in use are kept.
- **W8**: `sessionLocation` keeps its guards; only its comment is corrected.
- **R7**: `useCountdown` stays.
- **C2**: the change-email dialog keeps its shape.
- **B12** as a code change. The backfill is gone with the old migrations, and there is no production database, so issue 15 is closed.
- **X2**: moot, the demo components are deleted.

## Issues

| No. | What                                                          | Blocked by |
| --- | ------------------------------------------------------------- | ---------- |
| 01  | Send limit in `emailUserCode`, wrappers removed               |            |
| 02  | `freshAge: 0`, closed HTTP paths, ADR 0007                    | 01         |
| 03  | Confirm settings actions with a code in place                 | 02         |
| 04  | Allow-list for browser writes over HTTP                       |            |
| 05  | Delete only the replaced photo                                |            |
| 06  | Working privacy switches outside the privacy regions          |            |
| 07  | Remove the Functionality category, record the consent choices | 06         |
| 08  | Settings dialog: Back closes it after a save too              |            |
| 09  | A dialog keeps its look while open                            |            |
| 10  | Rejected Server Action calls show the toast                   |            |
| 11  | Small fixes, no visible change                                | 03         |
| 12  | `hasGoogleSignIn` as a plain query                            | 03         |
| 13  | Remove the template scaffolding                               |            |
| 14  | Research notes: what was built                                | 03, 07     |
| 15  | Production check (wontfix: no production database)            | 04         |
