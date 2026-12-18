# Deleting a user account with Better Auth

Researched 2026-12-17 against better-auth 1.7.30 and @better-auth/core 1.7.30 (installed), the Better Auth docs as served on that date, Next.js 16.5.3's bundled docs, and this repo's code. This is research, not a decision record. No code was changed and nothing was run against the database or email.

How to read it:

- **Docs** claims link to Better Auth's site, or to Next's docs in `node_modules/next/dist/docs/`.
- **Source** claims cite installed files with line numbers. Paths are short for `node_modules/better-auth/dist/...` (`ba/`) and `node_modules/@better-auth/core/dist/...` (`core/`).
- **Inferred** means read from the code paths, not run. **Not confirmed** means I couldn't settle it.
- Where docs and source disagree, the source wins, and it says so.

**What was built** differs from the recommendation below. `sendDeletionCode` in `src/server/auth/actions.ts` emails a code that can't sign in, and `deleteAccountWithCode` checks it in place (`confirmUserCode` in `src/server/auth/user-code.ts`), then deletes in the same request with the session the browser already has. No second sign-in: `session.freshAge` is 0, so the code, not the session's age, is what deleting asks for (docs/adr/0007-a-code-gates-sensitive-settings-actions.md). `/delete-user` and `/delete-user/callback` are closed over HTTP with `disabledPaths`, and `auth.api.deleteUser` still works. An earlier version signed in again with a sign-in code to get a fresh session, which left a second session behind.

## Summary

- **Off by default.** Turn it on with `user.deleteUser.enabled: true`. The endpoint is `POST /delete-user`, server `auth.api.deleteUser`, client `authClient.deleteUser` (Docs, Source).
- **What `/delete-user` needs from us**, in the order the code checks it (Source, `ba/api/routes/update-user.mjs:305-350`):
  1. A valid session, re-read from Redis, not a cookie cache.
  2. A `password`, if one is sent. We have none: sending one fails with `CREDENTIAL_ACCOUNT_NOT_FOUND`.
  3. A `token`, if one is sent. It's checked against the user and consumed, then the user is deleted.
  4. If `sendDeleteAccountVerification` is configured, an email is sent and nothing is deleted.
  5. Otherwise, a **fresh session**: created less than `session.freshAge` ago. The default is 1 day and we don't set it. A stale session gets `SESSION_EXPIRED`.
- **For us:** with no password and no verification email, deletion works only if the person **signed in within the last 24 hours**. Sessions last 7 days and refreshing them doesn't reset `createdAt`. So many people would hit "Session expired" (Source).
- **What gets deleted:** the `users` row and its `accounts` rows, inside a transaction. After the commit, the session tokens are removed from Redis and the session cookies expire. `posts` go by our own `ON DELETE CASCADE`. Better Auth doesn't touch them (Source, migration).
- **Left behind**, all short-lived or anonymous:
  - A Redis key `revoked-sessions-before-<userId>`, kept for 7 days.
  - Any unused sign-in code, keyed by email, for up to 5 minutes.
  - c15t consent records, which aren't linked to users in this app.
  - Emails already sent through Resend.
- **No soft delete** anywhere in Better Auth. `deleteUser` and the admin plugin's `removeUser` are hard deletes. The admin plugin's ban is the nearest thing (Docs).
- **No delete-account OTP type.** emailOTP's types are fixed: `email-verification`, `sign-in`, `forget-password` and `change-email` (Source). But with sign-in by code only, a fresh session already proves the person read a code recently. Signing in again with a code is the re-verification.
- **Recommendation:** option C as re-authentication. The dialog emails a sign-in code, `signInEmailOTP` turns it into a fresh session, and `deleteUser` then succeeds. Pair it with a short `session.freshAge` (for example 10 minutes), so only a just-entered code counts as fresh (section 8).

## 1. Turning it on

### Options (Source, `core/types/init-options.d.mts:910-945`)

```ts
user: {
  deleteUser?: {
    enabled?: boolean;
    sendDeleteAccountVerification?: (
      data: { user: User; url: string; token: string },
      request?: Request,
    ) => Promise<void>;
    beforeDelete?: (user: User, request?: Request) => Promise<void>;
    afterDelete?: (user: User, request?: Request) => Promise<void>;
    deleteTokenExpiresIn?: number; // seconds, default 1 day
  };
}
```

- `enabled`: without it, both routes log "Delete user is disabled" and return 404 (Source, `update-user.mjs:306-309`, `385-391`).
- `sendDeleteAccountVerification`: "if this is not set, the user will be deleted immediately" (type comment, line 917). It receives the full link and the bare token. The docs say the token can drive "a custom deletion page" ([users & accounts](https://www.better-auth.com/docs/concepts/users-accounts.md)).
- `beforeDelete`: runs before anything is deleted. Throwing an `APIError` stops it (Docs, Source `update-user.mjs:229-230`).
- `afterDelete`: runs after the user, sessions and cookies are gone (Source, `update-user.mjs:235-236`). The docs suggest it for "cleaning up user data".
- `deleteTokenExpiresIn`: lifetime of the emailed token, `|| 86400` seconds (Source, `update-user.mjs:332`).
- `session.freshAge`: seconds, default `60 * 60 * 24`. Setting it to `0` turns the check off, which is "not recommended" (Source, `core/types/init-options.d.mts:1061-1075`, `ba/context/create-context.mjs:150`). The docs advise against `0` "unless email verification is used for deletion" ([users & accounts](https://www.better-auth.com/docs/concepts/users-accounts.md)).

### Also available

- `databaseHooks.user.delete.before` / `.after` run on the delete itself. Returning `false` from `before` stops it (Source, `core/types/init-options.d.mts:1316-1326`). They also run for deletes that don't go through `/delete-user` (Inferred: `internalAdapter.deleteUser` calls `deleteWithHooks`, `ba/db/internal-adapter.mjs:295`).
- `freshAge` doesn't only gate deletion. `/list-sessions` and `/unlink-account` use `freshSessionMiddleware` too (Source, `ba/api/routes/session.mjs:353`, `ba/api/routes/account.mjs:277`). The docs only say "some endpoints" ([session management](https://www.better-auth.com/docs/concepts/session-management.md)).

## 2. The request paths

### `POST /delete-user` (Source, `ba/api/routes/update-user.mjs:247-355`)

Body: `{ callbackURL?: string, password?: string, token?: string }`, all optional.

1. `sensitiveSessionMiddleware` reads the session. With a database or secondary storage, it skips the cookie cache and reads the store (`session.mjs:287-315`). No session gives 401.
2. **Password**, if sent: it needs a credential account with a password, or the request fails with `CREDENTIAL_ACCOUNT_NOT_FOUND` (lines 311-319). Our users have none (section 4).
3. **Token**, if sent: it consumes `delete-account-<token>` and checks that its value is this user's id. The user is then deleted and the response is "User deleted" (lines 320-326, 242-246). **No freshness check on this path.**
4. **If `sendDeleteAccountVerification` is set:** it creates a 32-character token (`0-9a-z`), stored as `delete-account-<token>` with the user id as its value. It builds `${baseURL}/delete-user/callback?token=…&callbackURL=…` and calls the callback through `runInBackgroundOrAwait`, which is `after` here. The response is "Verification email sent" (lines 327-343). **Nothing is deleted, and freshness isn't checked.**
5. **Freshness:** with no password and `freshAge !== 0`, a session whose `createdAt` is `freshAge` or more ago gets 400 `SESSION_EXPIRED`: "Session expired. Re-authenticate to perform this action." (lines 345-349, `core/error/codes.mjs:29`).
6. Otherwise it deletes and responds `{ success: true, message: "User deleted" }` (lines 350-354).

Consequences:

- **No password and no verification email (us today):** deletion works only on a session created in the last 24 hours. Session refresh only moves `expiresAt`, never `createdAt` (Source, `session.mjs:199-202`), so using the site daily doesn't make a session fresh again. The docs agree: "The user must have a `fresh` session token" ([users & accounts](https://www.better-auth.com/docs/concepts/users-accounts.md)).
- **With `sendDeleteAccountVerification` set**, every call without a token sends an email. Immediate deletion and email confirmation can't both be the default. The token path is the only way to delete then (Inferred from the order above).

### `GET /delete-user/callback` (Source, `update-user.mjs:356-400`)

Query: `{ token: string, callbackURL?: string }`.

1. `originCheck` validates `callbackURL` against `trustedOrigins` (line 362).
2. It needs a session cookie in the browser that opens the link: no session gives 404 `FAILED_TO_GET_USER_INFO` (lines 392-393). **A link opened on another device, or in a different browser, fails.**
3. It consumes the token and checks it belongs to the signed-in user, then deletes (line 394).
4. It redirects to `callbackURL` if one was given, otherwise returns JSON (lines 395-399). Without `callbackURL` the person lands on a raw JSON page.

End to end: the dialog calls `deleteUser({ callbackURL })`. We email the `url`. The person clicks it in the same browser. Better Auth deletes the account, expires the cookies and redirects.

## 3. Server API or client, and cookies

- **Server Action:** `auth.api.deleteUser({ body: {}, headers: await headers() })`, the same shape as `signOut` and `updateProfile` in `src/server/auth/actions.ts`. On failure it throws an `APIError`, which `isAPIError` already handles there. `error.body.code` is `"SESSION_EXPIRED"`, `"INVALID_TOKEN"` and so on (Inferred from the existing `refusalFor`).
- **Cookies:** `deleteCurrentUser` calls `deleteSessionCookie(ctx)`. That expires `session_token`, `session_data` (and its chunks) and `dont_remember` (Source, `update-user.mjs:234`, `ba/cookies/index.mjs:244-258`). `nextCookies()`'s after-hook copies every `Set-Cookie` from the endpoint into Next's `cookies()` (Source, `ba/integrations/next-js.mjs:72-97`). So a Server Action's response clears the browser's cookies. It must stay the last plugin, as it already is.
- **Re-rendering:** "After you set or delete a cookie in a Server Function, Next.js can return both the updated UI and new data in a single server roundtrip" (Docs, `next/dist/docs/app/api-reference/functions/cookies.md:88`). That's what `signOut` relies on. `getCurrentUser` is `"use cache: private"`: browser-only, and not stored on the server across requests (Docs, `use-cache-private.md:14`). After deletion, call `refresh()` or `redirect()` in the action, as `updateProfile` does (Inferred).
- **`authClient.deleteUser`** (`src/lib/auth-client.ts` exists) hits `/api/auth/delete-user` over HTTP. It works too, but our error mapping, copy and translations live in Server Actions. **Use `auth.api` from a Server Action.**
- **The HTTP route stays open** once `enabled` is true: `/api/auth/[...all]` is mounted, so any signed-in browser can POST `/api/auth/delete-user` and skip our dialog. `disabledPaths` is checked only in the HTTP router's `onRequest` (Source, `ba/api/index.mjs:168-171`). Adding `"/delete-user"` and `"/delete-user/callback"` there would block HTTP and still allow `auth.api.deleteUser` from the server (Inferred: `auth.api` calls don't go through `onRequest`. Not tested). We already do this for `/sign-in/username`.

## 4. What gets deleted

### Our tables (Source, `src/server/db/auth-schema.ts`, `schema.ts`, `drizzle/*/migration.sql`)

| Table                   | Link to `users`                     | Removed by                                              |
| ----------------------- | ----------------------------------- | ------------------------------------------------------- |
| `users`                 | –                                   | Better Auth (`deleteMany`)                              |
| `accounts`              | `user_id` FK, `ON DELETE CASCADE`   | Better Auth first (`deleteManyWithHooks`), FK as backup |
| `posts` (example table) | `author_id` FK, `ON DELETE CASCADE` | **Postgres cascade only**                               |
| sessions                | no table: Redis only                | Better Auth, after commit                               |
| verifications           | no table: Redis only                | not touched (TTL)                                       |
| `c15t.*`                | none                                | not touched                                             |

- **There is no `sessions` or `verifications` table.** With `secondaryStorage` and no `storeSessionInDatabase` or `verification.storeInDatabase`, both live only in Redis (Docs: "the session will be stored in the secondary storage", [session management](https://www.better-auth.com/docs/concepts/session-management.md). Source: `internal-adapter.mjs:297`, `781-796`).
- **Our users have no `accounts` rows.** `signInEmailOTP` creates new users with `createUser` and links no account (Source, `ba/plugins/email-otp/routes.mjs:384-390`). The account delete is a no-op for them (Inferred).
- **Order inside `internalAdapter.deleteUser`** (Source, `ba/db/internal-adapter.mjs:292-312`). Everything runs in one transaction, since our adapter has `transaction: true`:
  1. It runs the `user` delete hooks.
  2. It skips session rows (we have none).
  3. It deletes the accounts and then the user.
  4. It re-checks that the user is gone, or fails with `FAILED_TO_DELETE_USER`.
  5. It queues the Redis cleanup for after the commit.
- **New tables pointing at `users` need `onDelete: "cascade"`**, or cleanup in `beforeDelete`. Otherwise the FK blocks the delete and it fails (Inferred). Better Auth only knows its own models.

### Redis (Source, `internal-adapter.mjs:94-120`, `584-606`)

After the commit, `deleteCachedUserSessions`:

- deletes each session token key listed in `active-sessions-<userId>`
- rewrites or deletes `active-sessions-<userId>`
- **sets `revoked-sessions-before-<userId>`** to the revocation time, for `max(session expiresIn, 1 day)`, which is 7 days with our defaults. Any session older than that time is treated as revoked.

`deleteCurrentUser` then calls `deleteUserSessions`, which queues the same cleanup again (`update-user.mjs:233`). It's harmless (Inferred).

Sessions on other devices end at once: their tokens are gone from Redis. Their cookies stay in those browsers but no longer resolve. We don't enable `session.cookieCache`, so no signed cookie can stand in for a session (Inferred from `src/server/auth/index.ts`).

### Left behind

- `better-auth:revoked-sessions-before-<userId>`: a UUID and a timestamp, expiring within 7 days (Source, above).
- `better-auth:verification:sign-in-otp-<email>`: only if a code was requested and not used. It expires with the code after 5 minutes (`expiresIn: 5 * 60`). Its key holds the email (Source, `email-otp/utils.mjs:4`, `internal-adapter.mjs:791`).
- `better-auth:verification:delete-account-<token>` (option B only): unused tokens live until `deleteTokenExpiresIn`. They can't be used once the user is gone, because the callback needs that user's session (Inferred).
- Rate-limit keys are `ip + path`, with no user in them (Source, `ba/api/rate-limiter/index.mjs:248`).
- **c15t consent records:** c15t keys `subject` by a visitor ID from its own cookie. A choice is linked to a user only through `identify()` or `PATCH /subjects/:id` (`docs/research/consent-and-analytics.md`, line 60). `src/` never calls either (searched), so nothing there is the user's. The `c15t` cookie stays in the browser.
- **Resend** keeps its own logs of sent emails, outside this app (Not confirmed).
- **`getCurrentUser`'s private cache:** cleared in the deleting browser by the cookie change and `refresh()`. In other tabs or devices it may show the old user until the next request that reads the session. Anything that acts on the session fails there (Inferred from the 5-minute `stale` default, `authentication-with-cache-components.md:294`).

## 5. emailOTP and re-verification

- **Types are a fixed enum:** `email-verification`, `sign-in`, `forget-password`, `change-email` (Source, `email-otp/routes.mjs:18-23`). The docs list only the first three ([email OTP](https://www.better-auth.com/docs/plugins/email-otp.md)), so the source wins. **No custom types, and no delete-account type.** The docs don't mention deletion or re-authentication.
- **Useful endpoints:**
  - `sendVerificationOTP` (`/email-otp/send-verification-otp`): `sign-in` codes go to anyone. Other types go only to existing users. It calls our `sendVerificationOTP` with `type` (routes.mjs:60-104).
  - `createVerificationOTP`: **server-only**. It issues and stores a code, then **returns it without calling our sender**, so we can send our own email (routes.mjs:112-125).
  - `checkVerificationOTP`: checks a code and **leaves it usable** ("restore"). A wrong guess counts as an attempt (routes.mjs:207-232, 727-748). Docs: a correct OTP "stays usable for the matching sign-in…".
  - `verifyEmailOTP` (`email-verification`): consumes the code and sets `emailVerified: true`. It creates a session only with `autoSignInAfterVerification` (routes.mjs:255-330).
  - `signInEmailOTP` (`sign-in`): consumes the code and **creates a new session** with a new `createdAt`, setting its cookie (routes.mjs:355-417).
- **Attempts:** 3 by default (`allowedAttempts`), then `TOO_MANY_ATTEMPTS` until a new code is sent (Docs, Source routes.mjs:733-734).
- **No documented "fresh OTP before deletion".** The closest documented pattern is change-email's `verifyCurrentEmail` ([email OTP](https://www.better-auth.com/docs/plugins/email-otp.md)).

**The clean way to require a code is to sign in again.** Freshness is what `/delete-user` checks, and in this app the only way to get a session is a code. So `signInEmailOTP` gives a fresh session, and `deleteUser` then passes (Inferred from section 2 and routes.mjs:410-416).

Other ways that work, but less cleanly:

- **`verifyEmailOTP` or `checkVerificationOTP`, then `deleteUser`:** the code is checked, but the session can still be stale. You'd also need `freshAge: 0`, which turns freshness off for `/list-sessions` and `/unlink-account` too.
- **Reading the token from `sendDeleteAccountVerification`:** a 32-character token is too long to type, so it can't work as a code.

## 6. Soft delete and grace periods

- **Better Auth has none.** `deleteUser` is described as permanent ([users & accounts](https://www.better-auth.com/docs/concepts/users-accounts.md)). The admin plugin's `removeUser` "Hard deletes a user from the database" ([admin](https://www.better-auth.com/docs/plugins/admin.md)).
- **The nearest thing is `banUser`** (admin plugin). It blocks sign-in, revokes all sessions and takes `banExpiresIn`. It adds `role`, `banned`, `banReason` and `banExpires` to `users`, plus admin endpoints ([admin](https://www.better-auth.com/docs/plugins/admin.md)). It's built for moderation, not self-service, and a banned person can't sign in to cancel.
- **A grace period would be custom.** For example:
  - Add a `deletionRequestedAt` column through `user.additionalFields`.
  - Revoke sessions on request.
  - Clear the field when the person signs in again, for example in `databaseHooks.session.create.after`.
  - Run a scheduled job that hard-deletes rows older than N days.

  The job has no session, so it can't call `auth.api.deleteUser`. It would need `(await auth.$context).internalAdapter.deleteUser(id)` (`$context` is exported, `ba/auth/base.mjs:53`) or the admin plugin's `removeUser` (Inferred. Not documented as a public pattern).

## 7. The username plugin

- `username` is a column on `users` with a unique constraint (`auth-schema.ts:22`, migration `add_usernames`). The plugin has no delete hook of its own (Source, `ba/plugins/username/index.mjs`, `schema.mjs:4-12`).
- **The handle is free the moment the row is gone.** `isUsernameAvailable` and `updateUser` would let someone else take it at once (Inferred from the unique column). Nothing in Better Auth reserves it.
- Holding it would be custom: a `retired_handles` table that `isAllowedHandle` (`src/server/auth/handle-check.ts`) consults, filled in `afterDelete`.

## Options for the flow

### A. Confirm dialog, then delete at once (fresh session)

- **What the person sees:**
  1. They click "Delete account" and a dialog opens.
  2. They type their handle or email to confirm, then click Delete.
  3. They're signed out on the home page.
- **Config:** `user.deleteUser.enabled: true`. Optionally `disabledPaths: [..., "/delete-user", "/delete-user/callback"]`.
- **Code:** a `deleteAccount(confirmation)` Server Action. It re-reads the session, compares the typed value, then calls `auth.api.deleteUser({ body: {}, headers: await headers() })`, `refresh()` or `redirect()`. Map `SESSION_EXPIRED` to "Sign in again to delete your account".
- **Security:** the cookie alone is enough within 24 hours of signing in. A stolen cookie or an unlocked laptop deletes the account. Typing the handle prevents slips, not attacks.
- **Catch:** most people's sessions are older than a day, so they would see "sign in again". That's a dead end unless we add C's code step. They'd have to sign out and back in.
- **Effort:** small. One action, one dialog state, error copy in EN and PL.

### B. Email confirmation link (`sendDeleteAccountVerification`)

- **What the person sees:**
  1. They click Delete, confirm, and see "Check your email".
  2. The email (EN or PL) has a link. Clicking it in the same browser deletes the account and lands them on a goodbye page.
- **Config:**
  - `enabled: true`.
  - `sendDeleteAccountVerification: async ({ user, url }) => sendDeleteAccountEmail({ to: user.email, url, locale: user.locale })`.
  - Optionally `deleteTokenExpiresIn: 60 * 60`.
- **Code:**
  - A Server Action calls `auth.api.deleteUser({ body: { callbackURL: `/${locale}/goodbye` }, headers })`.
  - A new email template in `src/server/email/`.
  - A goodbye page.
  - Better: email a link to our own localized page carrying the token, which calls `auth.api.deleteUser({ body: { token } })` from a button. That avoids a GET that deletes, and the raw JSON page when the callback has no `callbackURL` (Docs: "custom deletion page").
- **Security:**
  - Needs both the session and the inbox.
  - The link works only in the browser that holds the session. Opened on a phone after asking on a laptop, it fails with a 404 (section 2). That will confuse people.
  - An email scanner opening the link has no session, so it can't trigger deletion (Inferred).
  - The email goes out after the response (`after`). A failed send isn't shown to the person (Inferred).
- **Effort:** medium. A template, a page, link copy, and handling of the wrong-device case.
- **Note:** once configured, every deletion goes through email. A can't coexist with it.

### C. Code in the dialog, then delete (re-authentication)

- **What the person sees:**
  1. They click Delete, and the dialog explains what will be lost.
  2. They click "Email me a code" and see "Enter the 6-digit code we sent to you@…".
  3. They enter the code and click "Delete account". They're signed out on the home page.
- **Config:**
  - `enabled: true`.
  - Optionally `session.freshAge: 10 * 60`, so only a session from a just-entered code counts as fresh. This also shortens freshness for `/list-sessions` and `/unlink-account`, neither used yet.
  - Optionally disable the HTTP paths (section 3).
- **Code:**
  - `sendDeletionCode()`: re-reads the session. `auth.api.createVerificationOTP({ body: { email, type: "sign-in" } })` returns the code, and we send our own "delete your account" email in `user.locale`. (Or call `sendVerificationOTP` with `type: "sign-in"` and accept the sign-in email's wording.)
  - `deleteAccount(otp)`, in two steps:
    1. `auth.api.signInEmailOTP({ body: { email, otp }, headers })`. That consumes the code, makes a fresh session, and `nextCookies` sets its cookie.
    2. Then `deleteUser`. That call has to read the **new** cookie, which isn't in the current `headers()`. The simplest way is two calls: the dialog calls `confirmCode(otp)`, then `deleteAccount()` right away. In one call, you'd need `returnHeaders: true` and passing the `Set-Cookie` back as a `cookie` header (Not tested).
  - With a short `freshAge`, `deleteAccount()` called on its own is safe: it only works within minutes of a code.
- **Security:** needs the session and the inbox, in the same dialog and on the same device. That matches the strength of signing in, the only proof this app has. A stolen cookie can't delete. Codes allow 3 attempts and last 5 minutes.
- **Effort:** medium. Two or three actions, a code-entry state (reuse the sign-in form's code input), one email template, and copy in EN and PL.

### D. Soft delete with a grace period

- **What the person sees:** they confirm, are signed out, and get an email: "Your account will be deleted on 2027-01-16. Sign in before then to keep it."
- **Config and code:** all custom (section 6). That's a column, a migration, a session-create hook to cancel, a scheduled job (Vercel cron) that deletes through `internalAdapter` or the admin plugin, and two emails. Every query that lists people must also hide pending accounts.
- **Security:** recovers mistakes and hijacks within the window. But the data stays for the whole window. That needs saying in the privacy policy, and GDPR erasure "without undue delay" has to be weighed (Not confirmed, not legal advice).
- **Effort:** large. Nothing in Better Auth supports it.

## 8. Recommendation

**C, re-authentication with a code, with a short `freshAge`.** It fits an app where a code is the only credential. It uses Better Auth's own freshness check instead of switching it off. It works from any device in one dialog, and it reuses the sign-in code UI that people already know. B's same-browser link is a worse experience for the same security. A is either insecure (long `freshAge`) or a dead end (default).

### Sketch

`src/server/auth/index.ts`:

```ts
session: { freshAge: 10 * 60 }, // A session counts as fresh for 10 minutes after a code
disabledPaths: ["/sign-in/username", "/delete-user", "/delete-user/callback"],
user: {
  additionalFields: { /* as now */ },
  deleteUser: {
    enabled: true,
    // Optional: a "your account was deleted" email
    afterDelete: async (user) => {
      after(() => sendAccountDeletedEmail({ to: user.email, locale: user.locale }));
    },
  },
},
```

`src/server/auth/actions.ts`:

```ts
export async function sendDeletionCode(): Promise<{ ok: boolean }> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { ok: false };
  const code = await auth.api.createVerificationOTP({
    body: { email: session.user.email, type: "sign-in" },
  });
  await sendDeleteAccountCodeEmail({
    to: session.user.email,
    code,
    locale: session.user.locale,
  });
  return { ok: true };
}

/** Turns the code into a fresh session. The dialog calls deleteAccount() right after */
export async function confirmDeletionCode(otp: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return { ok: false, error: "signed-out" } as const;
  try {
    await auth.api.signInEmailOTP({
      body: { email: session.user.email, otp },
      headers: await headers(),
    });
    return { ok: true } as const;
  } catch (error) {
    // INVALID_OTP, OTP_EXPIRED, TOO_MANY_ATTEMPTS
    return { ok: false, error: codeRefusalFor(error) } as const;
  }
}

export async function deleteAccount() {
  try {
    await auth.api.deleteUser({ body: {}, headers: await headers() });
  } catch (error) {
    return { ok: false, error: deleteRefusalFor(error) } as const; // SESSION_EXPIRED → back to "send code"
  }
  redirect("/"); // Or refresh(); cookies are already expired by nextCookies
}
```

`signInEmailOTP` accepts extra body fields for new users only (`routes.mjs:381-383`). For an existing user they're ignored, so `locale` isn't needed here (Inferred).

**Dialog states** (`src/components/settings/delete-account-settings.tsx` plus a Base UI `AlertDialog` or `Dialog`):

1. **Explain:** what's deleted, and that it can't be undone. Buttons: Cancel, "Email me a code".
2. **Code:** the sign-in form's code input, with "Sent to you@…", Resend and Cancel. Errors: wrong code, expired, too many tries.
3. **Deleting:** pending state while `confirmDeletionCode` and then `deleteAccount` run.
4. **Done:** the redirect to home, signed out. Optionally a toast on the next page.

All strings go under `DeleteAccountSettings` in `en.json` and `pl.json`.

**Email:** `src/server/email/delete-account-code.tsx`, modelled on `sign-in-code.tsx`. Subject "Code to delete your account on {host}", the code, "expires in 5 minutes", and "If you didn't ask, ignore this and your account stays". Translated through `getTranslations({ locale, namespace: "DeleteAccountCodeEmail" })`. The locale comes from `session.user.locale`, not `Accept-Language`.

### Open decisions

1. **`freshAge`:** 10 minutes, 5, or keep 1 day? With 1 day, someone who signed in this morning deletes with a click and no code. Shorter makes the code required almost always.
2. **Skip the code when the session is already fresh?** It's simpler to always ask, and the same for everyone.
3. **Own deletion email** (`createVerificationOTP`), or reuse the sign-in email (`sendVerificationOTP`)? The own email is clearer about what the code does. The code also works for signing in either way, because it's a `sign-in` code.
4. **Also make them type their handle?** It's redundant with a code. It could replace a checkbox like "I understand this can't be undone".
5. **Handles:** free them at once (the default), or retire them so nobody can impersonate a deleted person?
6. **"Account deleted" email in `afterDelete`?** It's a useful receipt, and an alert if someone else did it.
7. **Disable `/delete-user` over HTTP?** Recommended, so the dialog is the only way in. Check that `auth.api.deleteUser` still works afterwards (section 3, not tested).
8. **Future tables:** every new table with a `userId` needs `onDelete: "cascade"`, or cleanup in `beforeDelete`. That's worth a line in `AGENTS.md` or the schema file.
