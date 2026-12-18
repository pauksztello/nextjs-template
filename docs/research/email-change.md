# Changing a signed-in user's email with Better Auth

Researched 2026-12-17 against better-auth **1.7.30** and @better-auth/core 1.7.30 (installed), the Better Auth docs as served that day, better-auth's GitHub security advisories, and this repo's code. This is research, not a decision record. No code was changed and nothing was run.

How to read it:

- Paths are short for `node_modules/better-auth/dist/...` (`ba/`) and `node_modules/@better-auth/core/dist/...` (`core/`). Line numbers are from the installed files.
- **Docs** claims link to better-auth.com. **Inferred** means read from the code, not run.
- Where docs and source disagree, the source wins, and the text says so.

**What was built** is the emailOTP code flow with `verifyCurrentEmail: true` (`changeEmail` in `src/server/auth/index.ts`). A change takes a code from the current address, then one from the new address. Our Server Actions call it through `auth.api` (`src/server/auth/email-change.ts`), and its two HTTP paths are closed with `disabledPaths`. The current address's code is made by `emailUserCode` in `src/server/auth/user-code.ts`, which also counts the codes an account is sent, because Better Auth's rate limit covers HTTP only. Google stays connected after a change, and the change dialog says so (docs/adr/0005-sign-in-methods-proven-when-added.md). The open decisions at the end were settled this way: (1) the code flow; (2) `verifyCurrentEmail`; (3) Server Actions, with the HTTP paths closed; (4) no fresh session, and `session.freshAge` is now 0 for everything (docs/adr/0007-a-code-gates-sensitive-settings-actions.md); (5) the Server Action emails the old address once the change is made (`confirmEmailChange`); (6) other sessions stay signed in; (7) Google stays connected, and `disableImplicitLinking` and `allowDifferentEmails` are unchanged; (8) the old address is free for a new sign-up at once, unless the new one is another spelling of the same Gmail mailbox (docs/adr/0006-gmail-addresses-compared-canonically.md); (9) the two emails have their own purposes, `confirm-email-change` and `pending-email-address`, and the one to the new address is in the account's language; (10) changes aren't logged. Section 1c and the other statements about "this app" describe it before the change was built, and their line numbers into `src/` are from then.

## Summary

- **Two flows exist.** Core `user.changeEmail` (`POST /change-email`) sends **links**, through `emailVerification.sendVerificationEmail`. The `emailOTP` plugin has its own **code** flow, `POST /email-otp/request-email-change` then `POST /email-otp/change-email`, turned on with `emailOTP({ changeEmail: { enabled: true } })`. Both are off by default (Source).
- **This app has no `emailVerification.sendVerificationEmail`.** With every user verified, core `/change-email` refuses with "Verification email isn't enabled" (`ba/api/routes/update-user.mjs:450-456`). So core's flow needs a link email this app doesn't have. The OTP flow needs only `sendVerificationOTP`, which the app already has. But it returns early for every type but `"sign-in"` (`src/server/auth/index.ts:176`), so change-email codes would be silently dropped today (Source).
- **OTP flow by default:** one code to the **new** address. The email changes only when that code is entered, and `emailVerified` becomes `true`. With `verifyCurrentEmail: true`, a code to the **current** address (`"email-verification"` type) is needed first (Source, Docs).
- **Neither flow needs a fresh session.** Both use `sensitiveSessionMiddleware`, which only re-reads the session from storage, unlike `deleteUser`/`unlinkAccount`. Neither revokes other sessions or emails the old address. After the change, every session's cached user in Upstash is rewritten with the new email (Source).
- **Google keeps working.** OAuth sign-in finds the user by `(providerId, accountId)`, Google's subject ID, before it looks at email. So the linked Google row still signs in to the user after the email moves away from the Gmail address. But the released old address can then be signed up as a **new** user with an email code (Source, Inferred).
- **Rate limits** apply only over HTTP, never to `auth.api` calls from Server Actions. Over HTTP, the app's `emailOTP` `rateLimit: { window: 60, max: 5 }` covers both OTP change-email paths (Source, Docs).
- **Docs vs source:** four disagreements, all listed in section 8.

## 1. What Better Auth offers

### 1a. Core `user.changeEmail` (link-based)

Options (Source, `core/types/init-options.d.mts:884-906`):

```ts
user: {
  changeEmail?: {
    enabled: boolean;                       // @default false
    sendChangeEmailConfirmation?: (data: { user; newEmail; url; token }, request?) => Promise<void>;
    updateEmailWithoutVerification?: boolean; // @default false
  }
}
```

The installed version calls it `sendChangeEmailConfirmation`. There is no `sendChangeEmailVerification` option. The email to the **new** address goes through the top-level `emailVerification.sendVerificationEmail` (`core/types/init-options.d.mts:632`), with `emailVerification.expiresIn` defaulting to 3600 s (`:673-675`).

- Endpoint `POST /change-email`, body `{ newEmail, callbackURL? }`, `use: [sensitiveSessionMiddleware]`. The server API is `auth.api.changeEmail`, operationId `changeEmail` (Source, `ba/api/routes/update-user.mjs:401-433`). The client is `authClient.changeEmail({ newEmail, callbackURL })` (Docs, https://www.better-auth.com/docs/concepts/users-accounts#change-email).
- Links land on `GET /verify-email?token=…&callbackURL=…`, served by `verifyEmail` (Source, `ba/api/routes/email-verification.mjs:125-315`).
- `/update-user` refuses an `email` field with `EMAIL_CAN_NOT_BE_UPDATED` (Source, `ba/api/routes/update-user.mjs:52`).

### 1b. `emailOTP` plugin's change-email (code-based)

Plugin options (Source, `ba/plugins/email-otp/types.d.mts:75-86`):

```ts
emailOTP({
  changeEmail?: { enabled?: boolean; verifyCurrentEmail?: boolean } // @default { enabled: false, verifyCurrentEmail: false }
})
```

| Step    | HTTP                                   | Server API                            | Client                                   | Body                 |
| ------- | -------------------------------------- | ------------------------------------- | ---------------------------------------- | -------------------- |
| Request | `POST /email-otp/request-email-change` | `auth.api.requestEmailChangeEmailOTP` | `authClient.emailOtp.requestEmailChange` | `{ newEmail, otp? }` |
| Confirm | `POST /email-otp/change-email`         | `auth.api.changeEmailEmailOTP`        | `authClient.emailOtp.changeEmail`        | `{ newEmail, otp }`  |

Sources: `ba/plugins/email-otp/routes.mjs:573-638` (request) and `:640-712` (confirm). Endpoint registration is at `ba/plugins/email-otp/index.mjs:44-45`. Docs: https://www.better-auth.com/docs/plugins/email-otp#change-email-with-otp.

- The code reaches the app through the existing `sendVerificationOTP({ email, otp, type: "change-email" }, ctx)` callback (Source, `ba/plugins/email-otp/routes.mjs:631-635`). `type` is `"sign-in" | "email-verification" | "forget-password" | "change-email"` (Source, `ba/plugins/email-otp/types.d.mts:12`).
- `/email-otp/send-verification-otp` refuses `type: "change-email"`. Codes of that type come only from `request-email-change` (Source, `ba/plugins/email-otp/routes.mjs:82-85`).
- The server-only `auth.api.createVerificationOTP({ body: { email, type } })` takes any type and returns the code without sending it (Source, `ba/plugins/email-otp/routes.mjs:110-129`). This is how `emailCode` in `src/server/auth/actions.ts:163-172` makes deletion codes. Note that a change-email code is stored under `change-email-otp-<userId>:<newEmail>` (`routes.mjs:623`, `utils.mjs:4-6`). So `createVerificationOTP` with `email: newEmail` would store it under a different key than `/email-otp/change-email` checks (Inferred).

### 1c. This app today

- `src/server/auth/index.ts:174-190`: `sendVerificationOTP` returns early unless `type === "sign-in"`. The comment says the plugin also has codes for email changes, which the app doesn't use.
- `src/server/email/code-email.tsx`: `CodeEmailPurpose` is `"sign-in" | "delete-account"`, with one message namespace each.
- The existing sensitive-action pattern (`src/server/auth/actions.ts:152-231`): a Server Action emails a **sign-in** code to the current address. A second action calls `auth.api.signInEmailOTP` with it to get a fresh session, then runs the sensitive `auth.api.*` call with that session's cookie. The comment at `:153-154` notes that `auth.api` calls are outside Better Auth's rate limit.

## 2. Verification model

### 2a. OTP flow

- **Default (`verifyCurrentEmail: false`):** one code, sent only to the **new** address (Source, `ba/plugins/email-otp/routes.mjs:623-636`; Docs, email-otp page).
- **`verifyCurrentEmail: true`:** the request must carry `otp`, a code for the **current** address stored under the `"email-verification"` type. It's checked and consumed before a code goes to the new address (Source, `routes.mjs:619-621`). The docs say to get it with `sendVerificationOtp({ email: current, type: "email-verification" })` (Docs). The source otherwise only logs a warning if `otp` is sent while the option is off (`routes.mjs:622`).
- **When it applies:** only at `/email-otp/change-email`, after the code is checked atomically (`atomicVerifyOTP`, `routes.mjs:687`, `:721-746`). The update is `{ email: newEmail, emailVerified: true }` (`routes.mjs:700-703`). Codes allow `allowedAttempts` (default 3) wrong guesses (`routes.mjs:727`) and expire per the plugin's `expiresIn`, 5 minutes here (`src/server/auth/index.ts:169`).
- **New address already taken:** at request time, the code is deleted unsent and `{ success: true }` is returned, so callers can't probe which addresses exist (`routes.mjs:628-631`). At confirm time, which needs a valid code, it fails with "Email already in use" (`routes.mjs:694-698`). `users.email` is also `unique()` in the schema (`src/server/db/auth-schema.ts:14`).
- **`emailVerified: false` on the current account:** the OTP flow doesn't check it. The confirm step sets `emailVerified: true` in every case (`routes.mjs:700-703`). In this app, OTP sign-ups are created with `emailVerified: true` (`routes.mjs:383-390`). Google sign-ups take Google's `email_verified` (`ba/oauth2/link-account.mjs:317-323`).
- **Advisory:** GHSA-2f9c-7xj7-gh55 says change-email codes were stored under a key that two address pairs could share, so a code from one account could be used from another. It's fixed in 1.7.16. The installed 1.7.30 keys codes by user ID and new address (`routes.mjs:623`) (https://github.com/better-auth/better-auth/security/advisories/GHSA-2f9c-7xj7-gh55).

### 2b. Core link flow (`/change-email`), for comparison

The branches below are checked in this order (Source, `ba/api/routes/update-user.mjs:435-517`):

1. Not `enabled` → `CHANGE_EMAIL_DISABLED`. Same address → "Email is the same".
2. None of the three paths available → "Verification email isn't enabled". This check comes early, so the "address taken" path can't be used to tell which addresses exist (`:444-456`).
3. **New address taken** → `{ status: true }`, nothing sent (`:457-461`).
4. **Current email unverified + `updateEmailWithoutVerification`** → the email updates **immediately**, the cookie updates, and a plain verification link goes to the new address if `sendVerificationEmail` is set (`:465-487`).
5. **Current email verified + `sendChangeEmailConfirmation`** → a link goes to the **old** address. Clicking it sends a verification link to the **new** address. Clicking that changes the email (`:488-504`; `ba/api/routes/email-verification.mjs:200-220`).
6. Otherwise → one link to the **new** address. Clicking it changes the email (`update-user.mjs:505-517`; `email-verification.mjs:221-246`).

On the final click, `emailVerified` is copied from the user's current value, not set to `true` (`email-verification.mjs:222-226`). Links are stateless JWTs signed with the auth secret. They carry `email`, `updateTo`, `requestType` and `userId` (`email-verification.mjs:14-20`). They're rejected if the bound user's email no longer equals `email`, or if a different user's session opens them (`:189-195`). Opening one doesn't sign anyone in. This is the fix for GHSA-hwq2-v29r-p69r: before 1.7.16, a change link could act on whoever later registered the released old address (https://github.com/better-auth/better-auth/security/advisories/GHSA-hwq2-v29r-p69r). The docs agree that the link "does not sign the user in" and that the new address counts as verified only if the old one was (Docs, users-accounts#change-email).

The final click doesn't re-check that the new address is still free. A race would hit the `unique` constraint instead (Inferred, `email-verification.mjs:221-226`).

## 3. Sessions, cookie cache and secondary storage

- **Session check:** both flows use `sensitiveSessionMiddleware`, which calls `getAuthoritativeSessionFromCtx`. With secondary storage, that re-reads the session with `disableCookieCache: true` (Source, `ba/api/routes/session.mjs:285-314`). It does **not** require a fresh session: `freshSessionMiddleware` (`:334`) isn't used. So `session.freshAge` (default 1 day, `ba/context/create-context.mjs:150`) doesn't gate email changes, unlike deletion and unlinking.
- **The requesting session:** after the update, `setSessionCookie` rewrites the current session's cookie and the session data with the new email. The OTP flow does this at `ba/plugins/email-otp/routes.mjs:705-712`. The core flow does it at `update-user.mjs:467-474` and `email-verification.mjs:228-235`, but only when the link is opened in a signed-in browser.
- **All the user's other sessions:** `internalAdapter.updateUser` queues `refreshUserSessions(user)` after the transaction commits. It reads `active-sessions-<userId>` from secondary storage and rewrites each live session's cached `{ session, user }` with the updated user, keeping its TTL (Source, `ba/db/internal-adapter.mjs:62-79`, `:681-693`). With this app's Upstash `secondaryStorage` (`src/server/auth/secondary-storage.ts`), every signed-in device sees the new email on its next session read (Inferred).
- **No revocation:** neither flow deletes or revokes other sessions (Source, both handlers above). This app's existing `signOutOtherSessions` (`src/server/auth/sessions.ts`, used by `endOtherSessions` in `actions.ts:303-313`) can do that separately. The docs say nothing about sessions after an email change. `revokeOtherSessions` exists only on `changePassword` (Docs, users-accounts; Source, `update-user.mjs:93`).
- **Cookie cache:** `session.cookieCache.enabled` defaults to `false` (`core/types/init-options.d.mts:1003-1013`), and this app doesn't set it. So there's no per-device cookie copy of the user to go stale (Source, `src/server/auth/index.ts`).

## 4. Google sign-in and `accountLinking`

- **The Google row keeps working.** `handleOAuthUserInfo` first calls `findAccountOwnerByKey({ providerId, accountId })` and, if it finds an owner, uses that user. Email lookup is only the fallback (Source, `ba/oauth2/link-account.mjs:111-157`). On sign-in through an already linked account, the user's email is only overwritten if `overrideUserInfoOnSignIn` is on (`:279-288`). That defaults to `false` (`core/oauth2/oauth-provider.d.mts:375-381`), and this app doesn't set it. `emailVerified` is only touched when the Google email equals the user's email (`:277`). So after a change, "Continue with Google" with the old Gmail still signs in to the same user, and the email stays as changed (Inferred).
- **Re-linking afterwards:** settings' "Connect Google" uses `authClient.linkSocial` (`src/components/settings/google-sign-in-method.tsx:66`). `linkOAuthAccount` refuses with `EMAIL_DOES_NOT_MATCH` when Google's email differs from the user's, unless `accountLinking.allowDifferentEmails` is on (Source, `ba/oauth2/link-account.mjs:72`). That defaults to `false`, and the type's comment warns it "might lead to account takeovers" (`core/types/init-options.d.mts:1148-1154`). So after moving off a Gmail address, a user who disconnects Google can't connect that same Google account again (Inferred).
- **The released old address:** once the user's email changes, no `users` row holds the old address. An email-code sign-in with it creates a **new** user, since sign-up isn't disabled (Source, `ba/plugins/email-otp/routes.mjs:370-394`). A Google sign-in with that Gmail still lands in the **original** user through the account key. So whoever controls the old Google account keeps access to the original account until Google is unlinked (Inferred).
- **New address belongs to another user:** blocked. See 2a (request: silent success, no send; confirm: "Email already in use"), plus the `unique` constraint.
- **New address equals another user's linked Google email:** this is only possible if that other user's primary email has itself moved away from their Gmail, because linking otherwise requires matching emails. The change isn't blocked: only `users.email` is checked. Afterwards, the code to that address signs in to this user, and Google signs in to the other user (Inferred, `link-account.mjs:111-157`; `routes.mjs:694`).
- **Implicit linking after a change:** a later Google sign-in whose verified email equals the user's **new** address, from a Google account not yet linked, is linked to this user automatically. Linking happens when the provider says the email is verified (or the provider is trusted), `requireLocalEmailVerified` (default `true`) is met, and `disableImplicitLinking` is not set (Source, `ba/oauth2/link-account.mjs:166-225`). `trustedProviders` is empty unless configured (`ba/context/helpers.mjs:156-161`), and this app doesn't configure it. The docs warn that trusted providers "may increase the risk of account takeover" and describe `disableImplicitLinking: true` as rejecting same-email OAuth sign-ins with `account_not_linked` (Docs, users-accounts#account-linking). The app's own comment flags "an email address that changed owners" as the remaining risk (`src/server/auth/index.ts:122-127`).
- **Unverified accounts:** `revokeUnprovenAccountAccess` removes all linked accounts and sessions from an `emailVerified: false` user when an email OTP proves the address (Source, `ba/db/revoke-unproven-account-access.mjs:19-56`, called at `ba/plugins/email-otp/routes.mjs:401-405`). It runs at **sign-in**, not on the change-email path, and the OTP change sets `emailVerified: true` directly.

## 5. Hooks and events for notifying the old address or logging

- `databaseHooks.user.update.before(data, context)` gets only the **partial update** (for example `{ email, emailVerified }`). It may return `false` to cancel, or `{ data }` to replace the update. `after(user, context)` gets the updated row (Source, `core/types/init-options.d.mts:1302-1315`). In the OTP and core-with-session paths, the old email is on `context.context.session.user.email`, since the endpoint's session hasn't been rewritten yet when the hook runs (Inferred). The core link opened without a session has no session in context (Inferred, `email-verification.mjs:194`). This app already has a `user.update.before` hook, which rejects `image` from HTTP requests (`src/server/auth/index.ts:66-75`).
- `emailVerification.beforeEmailVerification(user, request)` and `afterEmailVerification(user, request)` (`core/types/init-options.d.mts:681-687`). The OTP change calls both, with the **pre-change** user before and the updated user after (Source, `ba/plugins/email-otp/routes.mjs:699`, `:704`). The core flow calls `afterEmailVerification` only when the user was already verified (`email-verification.mjs:227`).
- `hooks.before` / `hooks.after` (`AuthMiddleware`, matched on `ctx.path`) run around HTTP endpoints (Source, `core/types/init-options.d.mts:1533-1542`).
- Nothing in either flow emails the old address after a change. Core's `sendChangeEmailConfirmation` asks the old address to **approve**, not just notifies it (Source, section 2b). The OTP flow has no old-address step unless `verifyCurrentEmail` is on (Source, section 2a).
- Email sending runs through `ctx.context.runInBackgroundOrAwait`, which this app routes to Next's `after` (`src/server/auth/index.ts:50`; `routes.mjs:632`). The docs advise not awaiting email sends, to avoid timing attacks (Docs, users-accounts#change-email).

## 6. Rate limiting

- **Only over HTTP.** `onRequestRateLimit` runs inside the router's `onRequest` (Source, `ba/api/index.mjs:168-176`). The docs say `auth.api` calls "aren't affected by rate limiting" (Docs, https://www.better-auth.com/docs/concepts/rate-limit). So Server Actions calling `auth.api.*` get none, as `actions.ts:153-154` already notes.
- **Enabled** only in production by default, with a global 100 requests per 10 s (Source, `ba/context/create-context.mjs:171-176`).
- **Storage:** defaults to `"secondary-storage"` when `secondaryStorage` is configured, else memory (Source, `create-context.mjs:176`). This app's limits therefore live in Upstash via `increment` (`src/server/auth/secondary-storage.ts:17-25`).
- **Order:** a built-in special rule applies first, then the first matching plugin rule overrides it, then `customRules` (Source, `ba/api/rate-limiter/index.mjs:237-284`).
  - Built-in: `/sign-in*`, `/sign-up*`, `/change-password*` and `/change-email*` → 3 per 10 s. `/send-verification-email`, `/email-otp/send-verification-otp` and some others → 3 per 60 s (`:305-319`).
  - emailOTP plugin: `/email-otp/request-email-change` and `/email-otp/change-email` (plus its other paths) → `opts.rateLimit` or the default 3 per 60 s (`ba/plugins/email-otp/index.mjs:70-134`). Here that's 5 per 60 s (`src/server/auth/index.ts:172`).
  - `/verify-email` (core link landing) has no special rule, so it gets the global limit.
- Keys are per IP and path (`rate-limiter/index.mjs:248`).
- **Code guessing** is also bounded separately by `allowedAttempts` per code (default 3, `routes.mjs:727`).

## 7. Established guidance (OWASP)

The OWASP Authentication Cheat Sheet has a section, "Changing A User's Registered Email Address" (https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html). In summary:

- **Common to all users:** check that the session is valid, store the new address as a _pending_ change, and confirm it before applying.
- **Users with MFA:** verify with MFA. Send a notification-only email to the **current** address, and a confirmation-required email to the **new** address. Use time-limited nonces.
- **Users without MFA:** re-authenticate (it names the current password). Require confirmation from **both** the current and the new address.
- The sheet notes that notification-only emails for password-only accounts, as Google uses, carry risks and rely on user vigilance.

This app has no passwords or MFA. Mapping "re-authenticate" onto a code sent to the current address is a reading of the sheet, not something it states.

## 8. Docs vs installed source

1. **Change-email OTP type.** The email-otp docs list `sendVerificationOTP`'s `type` as `"email-verification" | "sign-in" | "forget-password"`. The installed type and routes also pass `"change-email"` (`ba/plugins/email-otp/types.d.mts:12`, `routes.mjs:631-635`). **Source wins:** the callback must handle `"change-email"`.
2. **emailOTP `rateLimit`.** The email-otp docs page doesn't document it. The source has it, with default `{ window: 60, max: 3 }`, applied to both change-email paths (`types.d.mts:93-104` (option at `:101`); `index.mjs:120-133`).
3. **Rate-limit storage default.** The rate-limit docs say memory is the default and secondary storage must be chosen explicitly. The source picks `"secondary-storage"` automatically when `secondaryStorage` is set (`create-context.mjs:176`). **Source wins.**
4. **Special rate-limit paths.** The docs name `/sign-in/email` at 3 per 10 s. The source applies 3 per 10 s to every `/sign-in*`, `/sign-up*`, `/change-password*` and `/change-email*` path (`rate-limiter/index.mjs:305-311`). **Source wins.**

The users-accounts page's `sendVerificationEmail` is described only as "Required to send the verification email". The source makes it a hard requirement for verified users using core `/change-email` (`update-user.mjs:450-456`). That's consistent, but stricter than the page reads.

## Open decisions

1. **Which flow:** the emailOTP code flow (it fits the existing `sendVerificationOTP`/`sendCodeEmail` path), or core `/change-email` (it would need a link-based `emailVerification.sendVerificationEmail` and a `/verify-email` landing).
2. **Proof from the current address:** none (Better Auth's OTP default), `verifyCurrentEmail: true`, or the app's existing "sign-in code → fresh session" pattern before the change.
3. **Calling it:** HTTP endpoints from the client, which are rate limited, or Server Actions via `auth.api.*`, which aren't. And whether to close the HTTP paths with `disabledPaths`, as was done for `/delete-user`.
4. **Whether to require a fresh session.** Neither endpoint does.
5. **Notifying the old address** after the change (no built-in does it), and through which hook: `databaseHooks.user.update`, `afterEmailVerification`, or the Server Action itself.
6. **Other sessions:** whether to sign them out on a change, or leave them, since their cached user is refreshed anyway.
7. **Google after a change:** keep the linked Google account (it still signs in), unlink it, or warn the user. And whether `disableImplicitLinking` or `allowDifferentEmails` should change in light of addresses changing owners.
8. **The released old address:** whether it should be immediately available for a new sign-up, given that the original user's Google link still maps that Gmail to the original account.
9. **Email copy and purpose:** a new `CodeEmailPurpose` (or more) and messages in `en.json`/`pl.json`. And which locale the email to the new address uses.
10. **Whether to log changes** (an audit trail), and where.
