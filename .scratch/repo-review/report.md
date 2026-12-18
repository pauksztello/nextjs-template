# Repository review: findings

Reviewed on 2026-12-18, branch `main` at `38f4816` (plus an uncommitted `bun.lock`). No code was changed; this file is the only thing written to the repo.

## How this was produced

- 17 reviewers ran in parallel: seven for feature areas (auth in two parts, consent, email, db and migrations, settings UI, shared `ui`/`lib`, app shell), eight for libraries (Better Auth, next-intl, nuqs, Base UI, Drizzle rc, c15t, Next.js 16, and one for zod 4, React 19 and the small dependencies), one for dead code and one for docs.
- Eight adversarial verifiers then tried to disprove every finding against the code, the docs and the installed packages. A cross-cutting reviewer and an architect ran on what survived, and each had its own verifier.
- 115 raw findings: 3 refuted and dropped, 112 kept, merged here into 63 findings plus 4 concept reworks. Two findings and one rework could not be confirmed and are marked low confidence.
- Each finding ends with the reviewer ids it came from. "Corrections from verification" overrides the sketch above it where they disagree.

## Checks

| Command         | Result                    |
| --------------- | ------------------------- |
| `bun run test`  | 31 pass, 0 fail (5 files) |
| `bun lint`      | clean, 176 files          |
| `bun run build` | succeeds                  |

The failing tests that prove the bugs were written outside the repo and are pasted under each bug. They import repo modules by absolute path and were run from the repo root with `bun --env-file=.env.local test <file>`.

What was not done: nothing was run in a browser, so findings that depend on browser behaviour (B8, B9, B11, and the history parts of K4) are read from source and marked medium or low.

## Counts

| Group                  | Findings |
| ---------------------- | -------- |
| Bugs                   | 12       |
| Built-in replacements  | 7        |
| Reuse                  | 1        |
| Simplifications        | 9        |
| Consistency            | 5        |
| Dead code              | 5        |
| Server/client and data | 2        |
| Docs drift             | 14       |
| Concept rework         | 4        |
| Worth reconsidering    | 10       |

## Checked and found clean

- **i18n keys:** `en.json` and `pl.json` both have 185 keys, none missing on either side. Every key is reachable, including the 50 reached through maps and unions. The only dead ones belong to code proposed for removal (D1, D2).
- **Dependencies:** none unused. `@effect/sql-pg` is c15t's Postgres driver, `auth` and `@c15t/cli` supply script binaries, `shadcn` is imported by `globals.css`.
- **Schema and migrations:** the Drizzle schema matches the snapshots, `auth-schema.ts` matches a fresh `auth generate`, and the `email_canonical` backfill SQL agrees with `canonicalEmail()` on 14 probe addresses. `add_last_name/migration.sql` is not empty: it is one statement with no trailing newline.
- **Canonical email column:** `users.email_canonical` has a unique constraint. No N+1 queries and no missing index on a column the app queries. Two notes, not findings because they come from Better Auth's generated schema: `email_canonical` and `username` are nullable, and `accounts` has no unique index on `(provider_id, account_id)`.
- **Drizzle:** nothing to replace beyond R3. No app code opens a transaction or upserts; all other writes go through Better Auth's adapter.
- **Two sign-ups racing for one mailbox:** tested, the unique index holds and the loser gets the normal refusal.

## Bugs

### B1. Codes for signed-in actions have no send limit, so a session alone can guess the inbox code

> Merged finding: the fix and the removal of two thin wrappers (`emailCode`, `sendCurrentEmailCode`) are one change in `emailUserCode`. The three reviewers proposed different windows (5 a minute, 10 in 10 minutes, 10 an hour); 5 a minute still allows 15 guesses a minute, so pick the longer window and make the `tooManyCodes` text match it.

**Where:** `src/server/auth/user-code.ts:14-23`; `src/server/auth/actions.ts:161-181`; `src/server/auth/actions.ts:263-268`; `src/server/auth/actions.ts:325-330`; `src/server/auth/email-change.ts:16-23`; `src/server/auth/secondary-storage.ts:17-25`; `src/i18n/messages/en.json:34`; `src/test/email-change.test.ts:43-47`

**What's wrong:** Replaces auth-core-1, lib-better-auth-3, email-1 (no send limit, so 'session + inbox code' can be guessed with a session alone) and auth-core-6, email-3 (two shallow wrappers, `emailCode` and `sendCurrentEmailCode`, around `emailUserCode`). They are one change in one deep module: `emailUserCode` is the only seam all three flows (delete account, disconnect Google, change email address) pass. The three area fixes differ: 5 per minute via `secondaryStorage.increment` returning `tooManyCodes`; a handful per 10 minutes; 10 per hour via a new `redis.incr` that throws, which needs a new try/catch in three send actions. The returning variant is the shortest. The window matters more than they say: each code gives 3 of 1,000,000 guesses, so an even chance takes about 231,000 codes. At 5 per minute that is about 32 days of looping (and of emails to the owner); at 10 per hour about 2.6 years.

**Simpler version:**

```
// user-code.ts: the one place a signed-in user's code is made
export async function emailUserCode(user: { id: string; email: string; locale: Locale }, type, purpose) {
+  // Better Auth's rate limit covers HTTP only, and each new code brings 3 new guesses
+  if ((await secondaryStorage.increment(`user-codes:${user.id}`, 60 * 60)) > 10) return { error: "tooManyCodes" } as const;
   const code = await auth.api.createVerificationOTP({ body: { email: user.email, type } });
   await sendCodeEmail({ to: user.email, code, locale: user.locale, purpose });
+  return { codeSent: true } as const;
}

// actions.ts: delete emailCode (161-174) and the CodeEmailPurpose import
sendDeletionCode:    return emailUserCode(session.user, "sign-in", "delete-account");
disconnectGoogle:    return emailUserCode(session.user, "sign-in", "sign-in");
sendEmailChangeCode: return emailUserCode(session.user, "email-verification", "confirm-email-change"); // the type `verifyCurrentEmail` checks

// email-change.ts: delete sendCurrentEmailCode (16-23) and its imports; the test helper calls emailUserCode

`secondaryStorage.increment(key, ttl)` is already implemented (INCR + EXPIRE NX) and required by Better Auth's SecondaryStorage type (node_modules/@better-auth/core/dist/db/type.d.mts:160-171). With an hourly window the `EmailCode.tooManyCodes` text ('Try again in a minute', en.json:34 and pl.json) must say 'later', or keep 60 s / 5 and accept the weaker ceiling.
```

**Net lines removed:** about 14 · **Size:** S

**Changes behaviour:** Yes: after 10 codes in an hour (or 5 in a minute, whichever is chosen) the three dialogs answer 'Too many codes' instead of sending another. Nothing else changes.

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/@better-auth/core/dist/db/type.d.mts`; `node_modules/better-auth/dist/plugins/email-otp/routes.mjs`; https://www.better-auth.com/docs/concepts/rate-limit; https://www.better-auth.com/docs/plugins/email-otp.md

**Verifier:** Checked the code and Better Auth 1.7.30 source. `emailUserCode` (src/server/auth/user-code.ts:14-23) is the only caller of `auth.api.createVerificationOTP`, reached from `emailCode` (actions.ts:168-174, used by sendDeletionCode:180 and disconnectGoogle:267) and `sendCurrentEmailCode` (email-change.ts:17-23, used by actions.ts:328). Nothing counts calls: `createVerificationOTP` is `createAuthEndpoint.serverOnly` and just calls `issueOTP` (node_modules/better-auth/dist/plugins/email-otp/routes.mjs:112-128), and the plugin's `rateLimit: { window: 60, max: 5 }` (src/server/auth/index.ts:222) is HTTP-only, as the repo's own docs/research/email-change.md:124 and the comment at actions.ts:159 say. Each new code brings 3 guesses (`allowedAttempts || 3`, routes.mjs:733-735); `signInAgain` checks them through `auth.api.signInEmailOTP`, also unlimited. No ADR accepts this gap. `secondaryStorage.increment(key, ttl)` exists (secondary-storage.ts:17-25) and is required by the type (node_modules/@better-auth/core/dist/db/type.d.mts:160-171). The arithmetic holds (ln2 / 3e-6 = about 231,000 codes; 32 days at 5/min, 2.6 years at 10/h). Both wrappers are as shallow as described and the test helper is at email-change.test.ts:43-47. Not run as a test: the actions need Next's request scope (`headers()`), so this is a code walk-through, which keeps it at medium confidence.

**Corrections from verification:** 1) `emailCode` is actions.ts:164-174; lines 161-162 are the `CodeStart` type, which stays (three actions return it). 2) The doc comment on `emailCode` (why a sign-in code: Better Auth has no type for deleting or unlinking) must move to the two call sites or to `signInAgain`, or it is lost. 3) The sketch widens the `user` parameter to include `id`; `session.user` and the test's `current.user` both have it. 4) The argument for the hourly window is weaker than stated: the public HTTP routes `/email-otp/send-verification-otp` and `/sign-in/email-otp` are not in `disabledPaths` (index.ts:44-50) and let anyone, with no session, issue and guess sign-in codes for the same address at 5 per minute per IP in production. A Server Action limit stricter than that does not lower the overall ceiling. 5 per 60 s matches the existing limit and keeps the `tooManyCodes` text ('Try again in a minute', en.json:34, pl.json:34) true with no message change; 10 per hour needs both messages reworded, and they are shared with the sign-in form's 429. 5) Net lines removed is about 14-18 (email-change.ts also drops the `Locale` import; `emailUserCode` stays imported there only if still used: it is not, so the import shrinks to `codeErrorFor`). 6) The stored key will be `better-auth:user-codes:<id>` because of the prefix in secondary-storage.ts:11.

**Corrections on the same finding from another reviewer (`auth-core-1`):** The sketch needs `id` added to emailUserCode's user parameter (today `{ email, locale }`); callers already pass session.user, which has it. 5 codes a minute still leaves 15 guesses a minute (weeks of nonstop mail to the owner on average), so it bounds the attack, it does not end it; a longer window (lib-better-auth-3 suggests 600 s) is stronger. Returning the result from emailUserCode depends on auth-core-6. Same root cause as lib-better-auth-3: merge.

**Corrections on the same finding from another reviewer (`lib-better-auth-3`):** Confidence can be high: the claim 'a local test shows nothing either way' is wrong, since the missing limit is on auth.api calls, which the limiter never sees in any environment (see auth-core/probe.test.ts PROBE 1). emailUserCode needs `id` in its user parameter for the per-user key. Duplicate of auth-core-1: merge.

**Corrections on the same finding from another reviewer (`email-1`):** The sketch needs the Redis client exported: `redis` in src/server/auth/secondary-storage.ts:4 is a module-private const. With that export, the three try/catch blocks in the send actions and `id` in the parameter type, net is nearer -18 than -12. emailUserCode has no session in dev either, so the limit would also apply in development and tests (email-change tests send several codes per user; 10/hour per fresh user is enough). Severity note: needs a stolen session first, and ~230,000 rounds of server action calls for an even chance.

**Corrections on the same finding from another reviewer (`auth-core-6`):** Net about 15, not 18. The header comment at email-change.ts:9 names sendCurrentEmailCode and must change with it. One small cost: the knowledge that the current address's code is type "email-verification" moves out of email-change.ts (which owns requestEmailChangeEmailOTP) into actions.ts and the test helper.

**Corrections on the same finding from another reviewer (`email-3`):** Low confidence that it reads better: email-change.ts is written as the home of all three steps (header comment lines 9-11 names sendCurrentEmailCode and must be reworded), and inlining moves the 'email-verification is what verifyCurrentEmail checks' knowledge into actions.ts and the test. Also drops the `Locale` import (line 2). Net about 7 as stated.

**Proof:**

```
Test file: /private/tmp/claude-501/s/363104129170/scratchpad/agents/auth-core/probe.test.ts (PROBE 1). Run from the repo root: bun --env-file=.env.local test /private/tmp/claude-501/s/363104129170/scratchpad/agents/auth-core/probe.test.ts

const R = "src";
mock.module(`${R}/server/email/code-email.tsx`, () => ({ sendCodeEmail: async (e) => { sentCodes.push(e); } }));
const { auth } = await import(`${R}/server/auth/index.ts`);
const { requestEmailChange, sendCurrentEmailCode } = await import(`${R}/server/auth/email-change.ts`);
const { signIn } = await import(`${R}/test/sign-in.ts`);

test("PROBE 1: a signed-in session gets unlimited guesses at the current address's code", async () => {
  const current = newEmail(); const pending = newEmail();
  const session = await signIn(current);
  const user = (await auth.api.getSession({ headers: session }))!.user;
  const answers: string[] = [];
  for (let cycle = 0; cycle < 30; cycle++) {
    await sendCurrentEmailCode(user); // what sendEmailChangeCode() does
    const right = lastCodeTo(current);
    for (let guess = 0; guess < 3; guess++) {
      const wrong = right === "000000" ? "111111" : "000000";
      const { error } = await requestEmailChange(session, pending, wrong);
      answers.push(error ?? "ok");
    }
  }
  // 90 wrong guesses in a row; a limit would answer tooManyCodes / newCodeNeeded at some point
  expect(answers.filter((a) => a !== "wrongCode")).not.toEqual([]);
});

Output:
error: expect(received).not.toEqual(expected)
Expected: not []
(fail) PROBE 1: a signed-in session gets unlimited guesses at the current address's code [472.45ms]

All 90 wrong guesses in under half a second were answered 'wrongCode'; none was refused.
```

<sub>Reported by: cross-1, auth-core-1, lib-better-auth-3, email-1, auth-core-6, email-3</sub>

---

### B2. Name rules live only in the updateProfile Server Action; Better Auth's open HTTP paths take any name

> The sketch as written breaks Google sign-up without a family name: the `lastName` validator must be `.nullable()` (see corrections). Concept rework 2 fixes the same hole with one allow-list instead of per-field rules; take one or the other.

**Where:** `src/server/auth/actions.ts:30-34`; `src/server/auth/index.ts:82-89`; `src/server/auth/index.ts:92-98`; `src/server/auth/index.ts:151`; `src/hooks/use-switching-language.ts:10`

**What's wrong:** `profileUpdate` trims names and caps them at 100 characters (first name at least 1), but `/api/auth/update-user` stays open over HTTP for the language switcher and takes `name` and `lastName` unchecked, and `/api/auth/sign-in/email-otp` takes them at sign-up. A signed-in person can store a blank first name or a megabytes-long last name, which then sits in Postgres and in every Redis session of theirs. The hook already guards `image` against this same path; `name` and `lastName` were missed.

**Simpler version:**

```
Put the rules where every path passes, and keep only the shape in the action:

// index.ts, additionalFields: Better Auth runs validator.input on create and update and stores the parsed value
- lastName: { type: "string", required: false },
+ lastName: { type: "string", required: false, validator: { input: z.string().trim().max(100) } },

// index.ts, user.update.before: `name` is a core field with no validator, so treat it like `image`
- if (user.image !== undefined && context?.request) {
+ if ((user.image !== undefined || user.name !== undefined) && context?.request) {

// index.ts, user.create.before (email-code sign-up body and Google's given_name)
+ name: user.name.trim().slice(0, 100),

// actions.ts: the lastName rule now comes from the field
- z.strictObject({ lastName: z.string().trim().max(100) }),
+ z.strictObject({ lastName: z.string() }),
```

**Net lines removed:** about -3 · **Size:** S

**Changes behaviour:** Yes, for hand-made requests only: `/api/auth/update-user` with a `name` answers 400, an over-long `lastName` answers 400, and a sign-up name is trimmed and cut at 100. The profile form and the language switcher behave as before.

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/better-auth/dist/api/routes/update-user.mjs:47-58 (name and image passed through, additional fields via parseUserInput)`; `node_modules/better-auth/dist/db/schema.mjs:86-95 (validator.input is applied and its parsed value stored)`; `node_modules/better-auth/dist/plugins/email-otp/routes.mjs:377-390 (sign-up takes name and the rest of the body)`; https://www.better-auth.com/docs/concepts/database#extending-core-schema; https://www.better-auth.com/docs/concepts/database.md; https://www.better-auth.com/docs/concepts/users-accounts.md

**Verifier:** PROBE 2 and 2b fail as stated (update-user 200 with name " " and a 50,000-character lastName; sign-up takes 50,000-character names). update-user.mjs:54-60 passes `name` through unchecked and only additional fields go through parseUserInput; schema.mjs:86-94 applies validator.input and stores the parsed value. The bug holds. The sketch as written breaks Google sign-up, see corrections.

**Corrections from verification:** The lastName validator must accept null: `z.string().trim().max(100).nullable()` (or make mapProfileToUser return undefined instead of null). mapProfileToUser returns `lastName: profile.family_name ?? null` (index.ts:193), which goes through parseAdditionalUserInputFromProviderProfile -> parseInputData (oauth2/link-account.mjs:304), and parseInputData runs the validator for any value that is not undefined. Checked with /private/tmp/claude-501/s/363104129170/scratchpad/agents/verify-auth/null.ts: null throws 'Invalid input: expected string, received null', so every Google sign-up without a family name would fail with the sketch as written. Further behaviour change to state: a Google family_name over 100 characters, or an over-long lastName in the sign-up body, would refuse the sign-up (400) rather than be cut. Duplicate of auth-account-2 and lib-better-auth-2: merge.

**Corrections on the same finding from another reviewer (`auth-account-2`):** Same correction as auth-core-2: the lastName validator must accept null (`.nullable()`), or Google sign-ups without a family name fail with 'Invalid input: expected string, received null' (mapProfileToUser returns null, index.ts:193; parseInputData validates any non-undefined value, schema.mjs:86; shown in verify-auth/null.ts). The sketch does not cover names sent in the /sign-in/email-otp sign-up body for `name` (a create, not an update); auth-core-2's create.before line does. Duplicate: merge.

**Corrections on the same finding from another reviewer (`lib-better-auth-2`):** Same correction as auth-core-2: `validator: { input: z.string().trim().max(100) }` on lastName rejects the null that mapProfileToUser returns for a Google profile with no family name, failing that sign-up; use `.nullable()`. The alternative guard in hooks.before (refuse any /update-user key but `locale` when ctx.request is set) was not run by the reviewer or by me; it would not cover names in the sign-up body. Duplicate: merge.

**Proof:**

```
Test file: /private/tmp/claude-501/s/363104129170/scratchpad/agents/auth-core/probe.test.ts (PROBE 2 and 2b).

test("PROBE 2: /update-user over HTTP takes names the profile's Server Action refuses", async () => {
  const session = await signIn(newEmail());
  const response = await auth.handler(new Request(`${ORIGIN}/api/auth/update-user`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN, Cookie: session.get("cookie") ?? "" },
    body: JSON.stringify({ name: "   ", lastName: "x".repeat(50_000) }),
  }));
  const user = (await auth.api.getSession({ headers: session }))!.user;
  console.log("update-user status", response.status, "name:", JSON.stringify(user.name), "lastName length:", user.lastName?.length);
  expect(user.lastName?.length ?? 0).toBeLessThanOrEqual(100);
});

test("PROBE 2b: sign-up over HTTP takes any name", async () => {
  const email = newEmail();
  const otp = await auth.api.createVerificationOTP({ body: { email, type: "sign-in" } });
  const response = await auth.handler(new Request(`${ORIGIN}/api/auth/sign-in/email-otp`, {
    method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN },
    body: JSON.stringify({ email, otp, name: "n".repeat(50_000), lastName: "l".repeat(50_000) }),
  }));
  const body = await response.json();
  console.log("sign-up status", response.status, "name length", body.user?.name?.length, "lastName length", body.user?.lastName?.length);
  expect(body.user?.name?.length ?? 0).toBeLessThanOrEqual(100);
});

Output:
update-user status 200 name: "   " lastName length: 50000
Expected: <= 100  Received: 50000
(fail) PROBE 2: /update-user over HTTP takes names the profile's Server Action refuses [23.50ms]
sign-up status 200 name length 50000 lastName length 50000
Expected: <= 100  Received: 50000
(fail) PROBE 2b: sign-up over HTTP takes any name [19.09ms]
```

<sub>Reported by: auth-core-2, auth-account-2, lib-better-auth-2</sub>

---

### B3. Confirming with a code (disconnect Google, failed delete) leaves the old session alive and listed twice

> Concept rework 1 removes the second sign-in altogether; if that is taken, skip this fix.

**Where:** `src/server/auth/actions.ts:188-206`; `src/server/auth/actions.ts:271-283`; `src/server/auth/actions.ts:212-230`

**What's wrong:** `signInAgain` makes a second session with `auth.api.signInEmailOTP` and never ends the one the request came in on (Better Auth's sign-in creates a session and does not revoke the previous one: node_modules/better-auth/dist/plugins/email-otp/routes.mjs, `signInEmailOTP`). After Disconnect Google with a code, the browser holds the new cookie, while the old session stays valid in Redis until it expires and is listed under "Where you're signed in" as a second session of the same device. The same leftover remains when `deleteUser` fails after the re-sign-in.

**Simpler version:**

```
Smallest fix, in `signInAgain` after the sign-in succeeds (the old token is on `CurrentSession`):

  const fresh = new Headers({ cookie });
+ await auth.api.revokeSession({ body: { token: session.token }, headers: fresh });
  return { headers: fresh };

(`signInAgain` then takes `{ user, session, requestHeaders }`.) The finding under "Worth reconsidering" removes the second session altogether instead.
```

**Net lines removed:** about -3 · **Size:** S

**Changes behaviour:** Yes, the fix: after confirming with a code the account has one session for this browser instead of two, and the cookie the browser held before stops working.

**Confidence:** high (confirmed by the verifier)

**Docs:** https://www.better-auth.com/docs/concepts/session-management.md; `node_modules/better-auth/dist/plugins/email-otp/routes.mjs (signInEmailOTP)`; `node_modules/better-auth/dist/api/routes/session.mjs:379-420 (revokeSession)`; https://www.better-auth.com/docs/concepts/session-management#revoke-session

**Verifier:** Ran /private/tmp/claude-501/s/363104129170/scratchpad/agents/lib-better-auth/leftover-session.test.ts: fails as stated through the real actions (old cookie still signed in, 2 sessions listed after disconnectGoogleWithCode). Fix verified against api/routes/session.mjs:381-420.

**Corrections from verification:** Duplicate of auth-core-3 and auth-account-1: merge. This is the strongest proof of the three (it runs the actions themselves).

**Proof:**

```
Test at /private/tmp/claude-501/s/363104129170/scratchpad/agents/lib-better-auth/leftover-session.test.ts, run from the repo root with `bun --env-file=.env.local test <that path>`:

import { afterEach, expect, mock, setSystemTime, test } from "bun:test";
const REPO = "src";
const sentCodes: { to: string; code: string; purpose: string }[] = [];
mock.module(`${REPO}/server/email/code-email.tsx`, () => ({
  sendCodeEmail: async (email: { to: string; code: string; purpose: string }) => { sentCodes.push(email); },
}));
let browser = new Headers();
const setCookies: string[] = [];
mock.module(Bun.resolveSync("next/headers", REPO), () => ({
  headers: async () => browser,
  cookies: async () => ({ set: (name: string, value: string) => setCookies.push(`${name}=${value}`) }),
}));
const nextCachePath = Bun.resolveSync("next/cache", REPO);
const nextCache = await import(nextCachePath);
mock.module(nextCachePath, () => ({ ...nextCache, revalidateTag: () => {}, refresh: () => {} }));
const { auth } = await import(`${REPO}/server/auth/index.ts`);
const { disconnectGoogle, disconnectGoogleWithCode } = await import(`${REPO}/server/auth/actions.ts`);
const { listSessions } = await import(`${REPO}/server/auth/sessions.ts`);
const { signInWithGoogle } = await import(`${REPO}/test/google.ts`);
const { deleteUsers } = await import(`${REPO}/test/users.ts`);
const email = `lib-better-auth-${crypto.randomUUID()}@example.com`;
afterEach(() => { setSystemTime(); return deleteUsers([email]); });

test("disconnecting Google with a code leaves the account signed in once, in this browser", async () => {
  const { cookie } = await signInWithGoogle({ sub: crypto.randomUUID(), email });
  browser = new Headers({ cookie });
  expect(await listSessions(browser)).toHaveLength(1);
  setSystemTime(Date.now() + 2 * 24 * 60 * 60 * 1000);
  expect(await disconnectGoogle()).toEqual({ codeSent: true });
  const code = sentCodes.findLast((sent) => sent.to === email)?.code ?? "";
  expect(await disconnectGoogleWithCode(code)).toEqual({});
  const old = await auth.api.getSession({ headers: browser });
  console.log("old cookie still signed in:", old !== null);
  console.log("cookies set on the browser:", setCookies.map((c) => c.split("=")[0]));
  const sessions = await listSessions(browser);
  console.log("sessions listed:", sessions?.map((s) => ({ current: s.current, signedIn: s.signedIn })));
  expect(sessions).toHaveLength(1);
});

Output:
old cookie still signed in: true
cookies set on the browser: [ "better-auth.session_token", "better-auth.session_token" ]
sessions listed: [ { current: true, signedIn: 2026-12-17T23:38:28.470Z }, { current: false, signedIn: 2026-12-19T23:38:28.482Z } ]
error: expect(received).toHaveLength(expected)
Expected length: 1
Received length: 2
(fail) disconnecting Google with a code leaves the account signed in once, in this browser
 0 pass, 1 fail

(In the test the fake browser keeps sending the old cookie, so the old session shows as current; in a real browser the new cookie replaces it and the old one is the extra row.)
```

<sub>Reported by: lib-better-auth-1, auth-core-3, auth-account-1</sub>

---

### B4. Privacy tab switches do nothing for visitors outside Europe, Québec and the US privacy states (rule `world_none`)

> Use this sketch, not the explicit rule list another reviewer proposed: that one loses the US fallback and was rejected by the verifier.

**Where:** `src/server/consent/config.ts:17`; `src/components/settings/privacy-settings.tsx:36-60`; `docs/research/consent-and-analytics.md:75`

**What's wrong:** `recommendedPolicyRules()` in the installed c15t 3.3.0 ends with the `world_none` rule (model `none`), not the `worldOptOutNoPrompt()` rule the research table describes ("analytics on, can be turned off"). Under model `none` c15t's kernel accepts a save and records nothing (`choice_saveUnderNoneRegime` in node_modules/@c15t/core/dist/kernel/choice.js), so for a visitor from e.g. Brazil, Australia or Canada outside Québec the Privacy tab still lists Functionality and Measurement, the switch flips to off, and Google Analytics keeps running; after a reload the switch is on again. c15t's own controls hide themselves under this rule (the home page's `ConsentDialogLink` renders nothing), but our Settings dialog does not.

**Simpler version:**

```
Swap the world default for the opt-out one the research tested, in src/server/consent/config.ts:

  policyRules: [
    policyRulePresets.switzerlandOptIn(),
-   ...recommendedPolicyRules(),
+   // Without its last rule, `world_none`, under which c15t saves no choice at all
+   ...recommendedPolicyRules().filter((rule) => rule.id !== "world_none"),
+   policyRulePresets.worldOptOutNoPrompt(),
  ],

Checked with /private/tmp/claude-501/s/363104129170/scratchpad/agents/consent/fix-check.ts: `inspectPolicyRules` reports no errors or warnings, PL / CH / US-CA / US without a state / CA-QC / unknown country resolve to the same rules as today, and BR, CA-ON and US-WY resolve to `world_opt_out_no_prompt`, where turning Measurement off sets `effectivePermissions.measurement` to false. (Alternative that keeps `world_none`: render no switches when `useModel()` is `'none'`; then those visitors cannot turn analytics off at all.)
```

**Net lines removed:** about -2 · **Size:** S

**Changes behaviour:** Yes, for visitors matched by the world default only: their switches now take effect and are recorded; the home page's "Privacy settings" link (ConsentDialogLink) becomes visible to them because the rule carries `rights: ['preferences']`; and their consent records store the user agent (`storeUserAgent: true` on that preset). Still no banner and analytics still on by default for them. Everyone else: no change. Needs `bun consent:migrate`? No, rules are config only; a rebuild/redeploy applies them.

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/c15t/docs/concepts/policies.md (model 'none': "Stock consent controls stay hidden unless the rule grants privacy rights"; the recommended pack uses "a no-prompt none default for other known locations")`; `node_modules/@c15t/schema/dist-types/shared/policy-rule-presets.d.ts:113-127 (pack order, `none` for every other known location)`; `node_modules/@c15t/core/dist/kernel/choice.js (choice_saveUnderNoneRegime)`; https://c15t.com/docs/self-host/guides/policy-packs

**Verifier:** Ran /private/tmp/claude-501/s/363104129170/scratchpad/agents/consent/privacy-switch-none.test.ts from the repo root: 2 pass (PL, US-CA), 3 fail (BR, CA-ON, AU) for the stated reason (rule world_none, save returns confirmed: [] with no subjectId, switch shows off, effectivePermissions.measurement stays true). Installed pack is [europe_opt_in, quebec_opt_in, us_privacy_states_opt_out, world_none] (c15t 3.3.0, @c15t/schema 3.2.0); world_none has no rights and policy-rule-presets.d.ts:72-79 says worldOptOutNoPrompt is "Not part of the recommended pack". privacy-settings.tsx:36-60 filters only on draft.displayedCategories, and node_modules/c15t/docs/concepts/policies.md:27 says custom UI must read the rule's rights itself. No library layer prevents it. I also re-ran fix-check.ts: the filter variant keeps PL / CH / US-CA / US without a state / CA-QC / unknown as today and moves BR, CA-ON and US-WY to world_opt_out_no_prompt, with no inspectPolicyRules errors. The stated behaviour changes (rights: ['preferences'], storeUserAgent: true) match the preset object.

**Corrections from verification:** Proof is at kernel level with the offline transport, not the app in a browser; the in-app repro was not run by me either. The affected group includes US states outside the privacy-state list (US-WY resolves to world_none today), which the title's wording covers. Use this finding's filter sketch, not lib-c15t-1's explicit list.

**Corrections on the same finding from another reviewer (`lib-c15t-1`):** The sketch is wrong in one place and must not be used as written. The standalone policyRulePresets.usPrivacyStatesOptOut() has no regionFallbacks, while the one inside recommendedPolicyRules() has regionFallbacks: ["US"] (checked by printing both match objects). With the explicit list, a US visitor whose state is missing falls to europe_opt_in and gets a banner with analytics off, instead of today's opt-out; consent/fix-check.ts variant B_explicit shows `US  europe_opt_in opt-in`. That is an unstated behaviour change. Use consent-1's sketch: `...recommendedPolicyRules().filter((rule) => rule.id !== "world_none"), policyRulePresets.worldOptOutNoPrompt()` (net -2 lines, keeps both imports). Title and behaviour note are also inaccurate about the US: states outside the privacy-state list (e.g. US-WY) resolve to world_none today, so they are affected and do change. The "Privacy settings" link is on the home page (src/app/[locale]/page.tsx:84), not a footer component. Also missing from the behaviour note: world_opt_out_no_prompt sets storeUserAgent: true.

**Proof:**

````
Test file: /private/tmp/claude-501/s/363104129170/scratchpad/agents/consent/privacy-switch-none.test.ts (outside the repo; uses the repo's real rule list from src/server/consent/config.ts and c15t's kernel + preference draft, the same objects `useConsentDraft()` wraps. It resolves the rules with c15t's offline transport instead of the HTTP manifest, so no database is touched).

```ts
import { expect, test } from "bun:test";
import {
  createConsentKernel,
  createOfflineTransport,
} from "node_modules/@c15t/core/dist/index.js";
import { createPreferenceDraft } from "node_modules/@c15t/core/dist/preference-draft.js";
import config from "src/server/consent/config.ts";

// The same list <ConsentRoot options.consentCategories> gets in src/components/consent/consent.tsx:40
const consentCategories = ["necessary", "functionality", "measurement"] as const;

async function visitorFrom(country: string, region?: string) {
  const kernel = createConsentKernel({
    consentCategories,
    initialOverrides: { country, region },
    transport: createOfflineTransport({
      policyRules: config.manifest?.policyRules as never,
    }),
  } as never);
  await kernel.commands.init();
  return kernel;
}

for (const [country, region] of [["PL"], ["US", "CA"], ["BR"], ["CA", "ON"], ["AU"]] as const) {
  test(`turning Measurement off in the Privacy tab, visitor from ${country}${region ? `-${region}` : ""}`, async () => {
    const kernel = await visitorFrom(country, region);
    const before = kernel.getSnapshot();
    console.log(country, region ?? "", { rule: before.policyRule.id, model: before.model, measurementBefore: before.effectivePermissions.measurement });

    const draft = createPreferenceDraft(kernel);
    expect(draft.getState().displayedCategories).toContain("measurement");

    // First make sure it's on, as an accepting visitor would have it
    draft.set("measurement", true);
    await draft.save();
    // The switch's onCheckedChange(false): privacy-settings.tsx:57-60
    draft.set("measurement", false);
    const result = await draft.save();

    const after = kernel.getSnapshot();
    console.log(country, region ?? "", { saveResult: result, switchShows: draft.getState().values.measurement, measurementAfter: after.effectivePermissions.measurement, recorded: after.explicitChoice?.categories?.measurement });
    // The switch shows off ...
    expect(draft.getState().values.measurement).toBe(false);
    // ... so Google Analytics must be off too
    expect(after.effectivePermissions.measurement).toBe(false);
  });
}
```

Run from the repo root: `bun --env-file=.env.local test /private/tmp/claude-501/s/363104129170/scratchpad/agents/consent/privacy-switch-none.test.ts`

Output (bun test v1.4.3; the identical error block for CA-ON and AU shortened):
```
PL  { rule: "europe_opt_in", model: "opt-in", measurementBefore: false }
PL  { saveResult: { ok: true, subjectId: "sub_111DNzqZKHN7YjR2JP4qoHk9Ai", confirmed: [ "functionality", "measurement" ] }, switchShows: false, measurementAfter: false, recorded: { ..., value: false } }
US CA { rule: "us_privacy_states_opt_out", model: "opt-out", measurementBefore: true }
US CA { saveResult: { ok: true, subjectId: "sub_...", confirmed: [ "functionality", "measurement" ] }, switchShows: false, measurementAfter: false, recorded: { ..., value: false } }
BR  { rule: "world_none", model: "none", measurementBefore: true }
BR  { saveResult: { confirmed: [], ok: true, subjectId: undefined }, switchShows: false, measurementAfter: true, recorded: undefined }
63 |     expect(after.effectivePermissions.measurement).toBe(false);
error: expect(received).toBe(expected)
Expected: false
Received: true
(fail) turning Measurement off in the Privacy tab, visitor from BR [0.77ms]
CA ON { rule: "world_none", model: "none", measurementBefore: true }
CA ON { saveResult: { confirmed: [], ok: true, subjectId: undefined }, switchShows: false, measurementAfter: true, recorded: undefined }
(fail) turning Measurement off in the Privacy tab, visitor from CA-ON [0.42ms]
AU  { rule: "world_none", model: "none", measurementBefore: true }
AU  { saveResult: { confirmed: [], ok: true, subjectId: undefined }, switchShows: false, measurementAfter: true, recorded: undefined }
(fail) turning Measurement off in the Privacy tab, visitor from AU [0.38ms]

 2 pass
 3 fail
 15 expect() calls
Ran 5 tests across 1 file. [137.00ms]
```

Manual repro: `bun dev`, then open the site with the country forced to one outside the packs (the backend reads `x-vercel-ip-country`; send e.g. `BR` with a header-editing extension or a proxy), open Settings > Privacy, turn Measurement off: requests to google-analytics.com continue, no POST to /api/c15t/subjects is made, and after a reload the switch is on again.
````

<sub>Reported by: consent-1, lib-c15t-1</sub>

---

### B5. Confirming an email change throws when the pending mailbox was taken after the first code

**Where:** `src/server/auth/email-change.ts:51`; `src/server/auth/email-change.ts:61`; `src/server/auth/email-change.ts:45`; `src/server/auth/index.ts:233`

**What's wrong:** The mailbox is checked only when the pending email address is requested (requestEmailChange and the sendVerificationOTP skip). If another account takes another spelling of that Gmail mailbox in the up-to-5-minute window before the second code is entered, changeEmailEmailOTP runs the UPDATE, the unique index users_email_canonical_key rejects it, and confirmEmailChange rethrows the raw DrizzleQueryError (codeErrorFor rethrows anything that is not an APIError). The Server Action fails instead of answering. Data stays correct: the index holds. Low severity, no concurrency needed, just the order of steps.

**Simpler version:**

```
In confirmEmailChange, after reading the session and before changeEmailEmailOTP:

  if (await mailboxTaken(pendingEmail, current.user.id)) return { error: "spellingTaken" };

("spellingTaken" is already a CodeError, see src/lib/email-code.ts:33-34.) A tiny window remains between this check and the UPDATE; the unique index still covers it.
```

**Net lines removed:** about -2 · **Size:** S

**Changes behaviour:** Yes, only in the failing case: the change dialog gets a spelling-taken answer instead of a thrown Server Action error.

**Confidence:** high (confirmed by the verifier)

**Docs:** `docs/adr/0006-gmail-addresses-compared-canonically.md`

**Verifier:** Ran /private/tmp/claude-501/s/363104129170/scratchpad/agents/db/race.test.ts: the first test fails with DrizzleQueryError, 23505 on users_email_canonical_key, thrown out of confirmEmailChange; the second (two sign-ups at once) passes. Code agrees: mailboxTaken is checked only in requestEmailChange (email-change.ts:45) and in sendVerificationOTP (index.ts:233); the user.update hook (index.ts:99-109) only sets emailCanonical and its comment assumes the mailbox was already checked; codeErrorFor rethrows non-APIErrors (user-code.ts:27). No library layer turns the constraint error into an answer. 'spellingTaken' is a CodeError with a message (en.json:35).

**Corrections from verification:** The proposed check also answers 'spellingTaken' when the exact pending address (not only another spelling) was taken in the window, where the message's wording fits less well. Net -2 is right.

**Proof:**

```
Test at /private/tmp/claude-501/s/363104129170/scratchpad/agents/db/race.test.ts, run from the repo root with: bun --env-file=.env.local test /private/tmp/claude-501/s/363104129170/scratchpad/agents/db/race.test.ts

import { afterEach, expect, mock, test } from "bun:test";
type SentCode = { to: string; code: string };
const sentCodes: SentCode[] = [];
mock.module("@/server/email/code-email", () => ({ sendCodeEmail: async (email: SentCode) => { sentCodes.push(email); } }));
mock.module("@/server/email/email-changed-email", () => ({ sendEmailChangedEmail: async () => {} }));
const R = "/Users/paukstelo/Files/cathoclesia-new";
const { auth } = await import(`${R}/src/server/auth`);
const { confirmEmailChange, requestEmailChange, sendCurrentEmailCode } = await import(`${R}/src/server/auth/email-change`);
const { signIn } = await import(`${R}/src/test/sign-in`);
const { deleteUsers } = await import(`${R}/src/test/users`);
const emails: string[] = [];
afterEach(() => deleteUsers(emails.splice(0)));
const lastCodeTo = (to: string) => sentCodes.findLast((s) => s.to === to)!.code;

test("a mailbox taken between the two codes of an email change is answered, not thrown", async () => {
  const id = crypto.randomUUID().slice(0, 8);
  const current = `db-race-${id}@example.com`;
  const pending = `db.race.${id}@gmail.com`;
  const otherSpelling = `dbrace${id}@gmail.com`;
  emails.push(current, pending, otherSpelling);
  const session = await signIn(current);
  const user = (await auth.api.getSession({ headers: session }))!.user;
  await sendCurrentEmailCode(user);
  expect(await requestEmailChange(session, pending, lastCodeTo(current))).toEqual({});
  await signIn(otherSpelling); // another spelling of the pending mailbox signs up
  const result = await confirmEmailChange(session, pending, lastCodeTo(pending));
  expect(result.error).toBeDefined();
});

Output:
DrizzleQueryError: Failed query: update "users" set "email" = $1, "email_verified" = $2, "updated_at" = $3, "email_canonical" = $4 where "users"."id" = $5 returning ...
error: duplicate key value violates unique constraint "users_email_canonical_key"
  detail: "Key (email_canonical)=(dbrace131f6991@gmail.com) already exists."
  code: "23505"
(fail) a mailbox taken between the two codes of an email change is answered, not thrown [112.73ms]

The same file's second test (two sign-ups at once with two spellings of one mailbox) passed: statuses [200, 403], body {"code":"email_spelling_taken"}. Test accounts were deleted afterwards (0 left).
```

<sub>Reported by: db-1</sub>

---

### B6. A Server Action call that rejects freezes the name and handle fields, and takes down the page on sign-out

> Merged finding. It is a fix plus a consistency change and adds a few lines; it is here because the frozen input is a real bug.

**Where:** `src/components/settings/name-field.tsx:44-57`; `src/components/settings/handle-field.tsx:76`; `src/components/settings/handle-field.tsx:107-109`; `src/components/settings/session-row.tsx:89-96`; `src/components/settings/sign-out-other-sessions-button.tsx:15-22`; `src/components/settings/sign-out-confirm-dialog.tsx:34-38`; `src/components/auth/account-menu-items.tsx:82`; `src/components/settings/avatar-field.tsx:61-69`; `src/components/settings/glyph-picker-dialog.tsx:64-73`; `src/components/settings/photo-crop-dialog.tsx:65-73`; `src/components/auth/code-confirm-form.tsx:70-82`

**What's wrong:** Replaces auth-account-3, lib-misc-2, settings-ui-1 and settings-ui-3, which describe the same gap from four sides. The server's contract is one: an action resolves with `{ ok }` / `{ error }` for what Better Auth refuses and rejects for anything else (actions.ts rethrows on purpose), and the network can reject any call. The callers handle that three ways: avatar, glyph and photo use `useTransition` plus `.catch(() => ({ ok: false }))`; the code forms use `useActionState` plus try/catch; name, handle, session sign-out, sign-out-others and the account menu's Sign out have no catch, and name and handle also keep `pending` by hand, so it never ends. Fixing them one by one, as the four findings sketch, leaves the rule unwritten.

**Simpler version:**

```
One rule, the avatar-field one, at the five call sites without it:

// name-field.tsx, handle-field.tsx
- const [pending, setPending] = useState(false);
+ const [pending, startSaving] = useTransition();
- setPending(true);
- const result = await updateProfile(...);
- setPending(false);
+ const result = await updateProfile(...).catch(() => ({ ok: false, error: "failed" }) as const);
  (body of `save` wrapped in startSaving(async () => { ... }); name-field gains handle-field's `if (pending) return`)

// session-row.tsx:90, sign-out-other-sessions-button.tsx:16
+ .catch(() => ({ ok: false }))

// sign-out-confirm-dialog.tsx:36 and account-menu-items.tsx:82 (signOut has no result to show)
  await onConfirm().catch(() => toast.add({ title: t("signOutFailed"), type: "error" }));

No helper is worth it: `.catch(() => ({ ok: false }))` is as short as any wrapper's call. Say the rule once in the doc comment above `updateProfile` in actions.ts ('rejects for anything that isn't Better Auth's; callers catch').
```

**Net lines removed:** about 0 · **Size:** S

**Changes behaviour:** Only when a call rejects: the existing error toast shows and the input unlocks, where today the input stays read-only (name, handle) or Next's error screen replaces the page (sign-out paths).

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://react.dev/reference/react/useTransition; https://react.dev/reference/react/useTransition.md (section 'Displaying an error to users with an error boundary': a function passed to startTransition that 'throws an error or returns a rejected Promise' goes to the error boundary)

**Verifier:** Every cited line exists and reads as described. With catch: avatar-field.tsx:63, glyph-picker-dialog.tsx:66, photo-crop-dialog.tsx:67 (`useTransition` + `.catch`), code-confirm-form.tsx:70-82 and change-email-dialog.tsx:122 (`useActionState` + try/catch), and handle-field.tsx:84 for `checkHandle`. Without: name-field.tsx:53-57 and handle-field.tsx:107-109 (hand-kept `pending` via `useState`, so a rejected `updateProfile` skips `setPending(false)` and the input stays `readOnly`), session-row.tsx:89-96, sign-out-other-sessions-button.tsx:15-22, sign-out-confirm-dialog.tsx:34-38, account-menu-items.tsx:82. The server contract is as stated: `refusalFor` and `codeErrorFor` rethrow anything that is not an APIError (actions.ts:43-44, user-code.ts:26-27), as do endSession/endOtherSessions (actions.ts:293, 306). The sketch keeps the happy path and is about net 0 lines.

**Corrections from verification:** 1) account-menu-items.tsx:82 calls `signOut()` outside any transition, so a rejection there is an unhandled promise rejection (nothing visible in production), not Next's error screen; the error screen applies to the three paths that run inside `startTransition` (session-row, and both uses of SignOutConfirmDialog). 2) `signOutFailed` lives in the `SessionsSettings` namespace (en.json:194, pl.json:194). SignOutConfirmDialog already uses that namespace but does not import `toast`; SignOutMenuItem uses `AccountMenu`, which has no such key, so the sketch there needs a new key in en.json and pl.json (or a second `useTranslations`) plus the `toast` import: about +4 lines, so net is slightly negative, around -4, not 0. 3) With the catch inside SignOutConfirmDialog, the `.catch` in sign-out-other-sessions-button.tsx is redundant unless it is kept to show its own toast; pick one place. Note the dialog still closes after a failed confirm (`onOpenChange?.(false)` runs after the catch). 4) In name-field and handle-field keep the early returns (`setValue(saved)`, `keepSaved`) outside `startSaving`, so those updates stay urgent; only the awaited call and what follows it go inside.

**Corrections on the same finding from another reviewer (`auth-account-3`):** handle-field also has the save spinner at line 166 stuck. Net 0 is right.

**Corrections on the same finding from another reviewer (`settings-ui-1`):** Sketch: keep the early-return guards (`next === saved`, `!changed || pending`, keepSaved) OUTSIDE startSaving; inside a transition those setValue calls on a controlled input become non-urgent updates. Only the await and what follows belong in the transition. The handle fallback must be `{ ok: false, error: "failed" } as const`; the name one only needs `{ ok: false }`. Net lines is closer to 0-2 than 4 (the closing `});` and the `.catch` offset the two removed setPending lines); a plain try/catch/finally around the await is about the same size. With useTransition, pending also lasts until the refresh render commits (slightly longer read-only on success).

**Corrections on the same finding from another reviewer (`lib-misc-2`):** Line numbers: name-field setPending(false) is line 57; the stuck flag is the bug, the error-boundary outcome for session-row relies on React 19's documented transition behaviour and was not reproduced. Net is about 0 to 2.

**Corrections on the same finding from another reviewer (`settings-ui-3`):** For signing out this session, `onConfirm={signOut}` returns void, so it needs a small wrapper that catches and toasts signOutFailed (about +3 lines); total is nearer -4 than -2 net (i.e. it adds lines). It is a consistency fix that adds code, not a simplification.

**Proof:**

```
Not run: no DOM test library is installed and I was not allowed to start the dev server, so this is by code reading plus repro steps.
1. bun dev, sign in, open /?settings=account.
2. DevTools > Network > Offline (or stop the dev server).
3. Change First name and press Enter (or Tab away).
Expected: error toast, saved name back, input editable. Actual: input is read-only until the dialog is closed and reopened, no toast, console shows an unhandled rejection from updateProfile. Same with the handle field, which also keeps its spinner.
For the double save: with the network throttled to Slow 3G, change the name, press Enter, click into the (read-only) input and click out again before the response: two updateProfile requests and two success toasts.
```

<sub>Reported by: cross-2, auth-account-3, settings-ui-1, lib-misc-2, settings-ui-3</sub>

---

### B7. Overlapping photo saves can delete the photo the account ends up with

> Changes a consequence recorded in ADR 0004; see concept rework 3 and Worth reconsidering.

**Where:** `src/server/auth/avatar-photos.ts:39-47`; `src/server/auth/actions.ts:102`; `src/server/auth/actions.ts:139`

**What's wrong:** Each save's cleanup lists the folder and deletes everything but the photo that save stored. If two saves overlap (two tabs or devices), the earlier save's cleanup can run after the later one stored its photo and set `image` to it, and deletes it. The account then points at a deleted file and the stale one is kept. The comment says clearing the folder 'catches photos an overlapping save left behind'; it can also remove the winner.

**Simpler version:**

```
Delete what was replaced, not everything else. That also drops the list call (the 'advanced operation per change' ADR 0004 notes) and the `keep` parameter:

  // actions.ts, replaceAvatar
  after(deletePhoto(user.image));          // the avatar this save replaced, if it's a photo
  // avatar-photos.ts
  export const deletePhoto = (url) => isPhotoUrl(url) ? del(url).catch(log) : undefined;
  // deletePhotos(userId) stays as it is for account deletion, without `keep`

A loser of an overlap then leaves one orphan until the account is deleted, instead of a broken avatar. ADR 0004's second consequence line would need the same edit.
```

**Net lines removed:** about 0 · **Size:** S

**Changes behaviour:** Yes: an avatar change deletes only the previous photo. Files a failed save left behind are no longer swept on the next change, only when the account is deleted.

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://vercel.com/docs/vercel-blob/using-blob-sdk.md; `docs/adr/0004-store-photos-in-vercel-blob-for-now.md`

**Verifier:** The interleaving is real in the code: replaceAvatar starts deletePhotos(user.id, image) at once (actions.ts:102), which lists the folder and deletes every blob but its own `keep` (avatar-photos.ts:39-47). A second save from another tab or device that has put its photo before that list returns loses the file while users.image ends up pointing at it. The test reproduces the ordering against a fake store (not a real timed race), so medium confidence is right. Nothing in Better Auth or Blob prevents it.

**Corrections from verification:** The sweep is recorded in ADR 0004 ('Every avatar change clears that folder except the current photo'), so the fix edits a recorded consequence and should be decided with it; the finding says so. `isPhotoUrl` does not exist in the repo (grep finds nothing), so the sketch adds a helper: net is slightly negative, not 0. uploadPhoto's failure branch (actions.ts:139) must then delete the just-stored `url`, not session.user.image. The stated behaviour change (orphans from failed saves stay until account deletion) is correct.

**Corrections on the same finding from another reviewer (`lib-misc-1`):** ADR 0004 records the current behaviour as a consequence ('Every avatar change clears that folder except the current photo'), so the fix changes a recorded consequence and the ADR line needs updating; it also saves the list call the ADR counts as a cost. In the sketch, `url?.includes('/avatars/')` also matches glyph URLs (`/avatars/glyphs/<seed>.svg`, src/lib/glyph.ts:6): del() would be called with a relative path and the error only logged; test for an absolute blob URL instead. `user.image` there is the session's value read at the start of the request. Likelihood stays low (two saves within the same second or so).

**Proof:**

```
The interleaving, run in order against a fake store (same file; the real race needs two requests timed against each other, which I did not reproduce):

test("an earlier save's cleanup doesn't delete the photo a later save just stored", async () => {
  const userId = crypto.randomUUID();
  const png = new Blob([new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: "red" } }).png().toBuffer())]);
  // A: put, updateUser(A). B: put, updateUser(B). Then A's after() cleanup runs
  const a = await savePhoto(userId, png);
  const b = await savePhoto(userId, png); // users.image is now B
  console.log("stored before A's cleanup: A", store.has(a), "B", store.has(b));
  await deletePhotos(userId, a); // A's cleanup, keep = A
  console.log("stored after A's cleanup: A", store.has(a), "B (users.image)", store.has(b));
  expect(store.has(b)).toBe(true);
});

Output:
stored before A's cleanup: A true B true
stored after A's cleanup: A true B (users.image) false
error: expect(received).toBe(expected)
Expected: true
Received: false
(fail) an earlier save's cleanup doesn't delete the photo a later save just stored [22.25ms]
```

<sub>Reported by: auth-account-4, lib-misc-1</sub>

---

### B8. After any save in the dialog, closing settings no longer goes Back and leaves a duplicate history entry

> Read from Next 16.5.3 source, not reproduced in a browser. Concept rework 4 is the structural fix.

**Where:** `src/components/settings/settings-dialog.tsx:38`; `src/components/settings/settings-dialog.tsx:56-61`; `src/hooks/use-redirect-error.ts:19-20`

**What's wrong:** Closing relies on `history.state.openedSettings`, set by `openSettings`. Every Server Action that calls `refresh()` (name, handle, avatar, sessions, email change) makes Next's router rewrite the current entry with `replaceState({__NA, __PRIVATE_NEXTJS_INTERNALS_TREE})` and without custom state: node_modules/next/dist/client/components/app-router.js:95-110 spreads `window.history.state` only when `pushRef.preserveCustomHistoryState` is true, and navigations from the server-action/refresh reducers set it false (app-router-state.js:527). So after one save the marker is gone, close takes the `setTab(null)` branch, and the entry pushed on open stays behind as a second copy of the page: Back appears to do nothing once.

**Simpler version:**

```
Two ways, lead to pick:
(a) Keep Back-closes: cannot rely on history.state surviving. Needs a marker Next does not wipe (re-apply it in an effect after each router commit), which adds code.
(b) Simpler, changes behaviour: open with replaceState instead of pushState and always close with setTab(null). Removes the marker, the `openedSettings` branch, the hand-written replaceState in onTabChange (setTab works again) and the state-keeping comment in use-redirect-error.ts. About 10 lines less, but Back (and Android's back gesture) no longer closes the dialog.
```

**Net lines removed:** about 10 · **Size:** S

**Changes behaviour:** (a) No, restores the documented behaviour. (b) Yes: Back leaves the page instead of closing settings.

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/next/dist/client/components/app-router.js (HistoryUpdater, lines 90-111)`; `node_modules/next/dist/client/components/app-router-state.js:527`; `node_modules/next/dist/docs/app/getting-started/linking-and-navigating.md`

**Verifier:** Verified against Next 16.5.3 source. HistoryUpdater (node_modules/next/dist/client/components/app-router.js:95-110) spreads window.history.state only when pushRef.preserveCustomHistoryState is true. A Server Action that calls refresh() goes serverActionReducer -> navigateToKnownRoute -> completeSoftNavigation (app-router-state.js:432, pushRef at :524-528 sets preserveCustomHistoryState: false, pendingPush true but same URL so the replaceState branch runs). So the entry is rewritten as {__NA, __PRIVATE_NEXTJS_INTERNALS_TREE} and `openedSettings` is gone. After that settings-dialog.tsx:59 is false and :60 runs setTab(null), which replaces the pushed entry in place, leaving [page, page]. updateProfile, setAvatar/uploadPhoto (replaceAvatar), endSession, endOtherSessions all call refresh() (src/server/auth/actions.ts:73,103,297,310). Only preserveCustomHistoryState: true paths are restore/traverse (:558) and initial state. Not run in a browser; source reading is unambiguous, so medium confidence stands.

**Corrections from verification:** Option (b) estimate of ~10 lines is plausible (onOpenChange and onTabChange collapse to setTab, marker and two comments go). Option (b) plainly changes behaviour (Back and the Android back gesture leave the page instead of closing settings), as stated. For option (a), note any fix that writes history itself must not pass an object carrying Next's `__NA` key as state: Next's patched pushState/replaceState (app-router.js:286-312) treats such calls as internal and skips the useSearchParams sync.

**Proof:**

```
Not run in a browser (dev server not allowed); from Next 16.5.3 source plus repro steps.
1. Sign in, open any page, open the account menu > Settings (history: [page, page?settings=account {openedSettings:true}]).
2. Change First name and press Enter (updateProfile calls refresh()).
3. In the console: history.state.openedSettings is now undefined.
4. Close the dialog. history.length is unchanged and the URL has no ?settings; press Back: the same page shows again (the duplicate entry) instead of the page before.
```

<sub>Reported by: settings-ui-2</sub>

---

### B9. ResponsiveDialog swaps Dialog for Drawer at 768px, which closes open dialogs and resets their forms

**Where:** `src/components/responsive-dialog.tsx:52`; `src/components/responsive-dialog.tsx:69`; `src/hooks/use-mobile.ts:4`; `src/components/settings/settings-dialog.tsx:69`

**What's wrong:** ResponsiveDialog returns <Drawer> or <Dialog> depending on useIsMobile(), so when the width crosses 48rem React unmounts one tree and mounts the other. Everything inside loses its state: a trigger-opened dialog (delete account, disconnect Google, sign out others) closes, and CodeConfirmForm, an unsaved name or handle, and a half-done email change inside the settings dialog all start over. Most phones are wider than 768px in landscape, so rotating the phone is enough.

**Simpler version:**

```
No shorter fix exists; the two options are:
(a) Keep the look the dialog opened with until it closes (track it in ResponsiveDialog, about +8 lines).
(b) Use one component for both looks. Base UI documents that Drawer extends Dialog, so one Drawer could be restyled as a centred dialog from md: in CSS, with no JS switch. That keeps swipe-to-dismiss on desktop, since Drawer has no prop to turn it off.
```

**Net lines removed:** about -8 · **Size:** M

**Changes behaviour:** Yes: an open dialog or drawer would keep its content and state when the screen is rotated or resized, instead of closing or starting over.

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://base-ui.com/react/components/drawer.md; `node_modules/@base-ui/react/docs/react/components/drawer.md (line 284: "Drawer extends Dialog")`; `node_modules/@base-ui/react/docs/react/components/dialog.md (Portal keepMounted default false)`

**Verifier:** src/components/responsive-dialog.tsx:52-80 returns <Drawer>…</Drawer> or <Dialog>…</Dialog> from the same position depending on useIsMobile(), which subscribes to matchMedia("(width < 48rem)") (src/hooks/use-mobile.ts:4-18). Different element types at one position make React unmount the whole subtree, so state inside is lost: DeleteAccountDialog (delete-account-dialog.tsx:17-37) is uncontrolled with a trigger, so it closes and CodeConfirmForm restarts; SettingsDialog stays open (open comes from the URL, settings-dialog.tsx:55,69-72) but its children remount, so EmailField's open/attempt state and ChangeEmailDialog's useActionState reset. Nothing in Base UI or Next.js prevents this. Not run (no DOM test environment in the repo), so medium confidence is right.

**Corrections from verification:** Option (a) costs more than 8 lines: for the trigger-opened (uncontrolled) dialogs ResponsiveDialog does not know whether it is open unless it also wraps onOpenChange, so expect about +12 to +15. The claim in option (b) that Drawer has no prop to turn swiping off was not checked against DrawerRoot.d.mts beyond seeing only `swipeDirection` there; treat it as unverified.

**Proof:**

```
Not run: the repo has no DOM test environment (no happy-dom, jsdom or testing-library) and no dev server was running, so this is from reading the code. Repro steps:
1. Start the app, sign in, and open /en?settings=account in a window wider than 768px.
2. Click Delete account, then Send code. The code field appears.
3. Narrow the window below 768px (or in DevTools device mode rotate a phone from landscape to portrait).
Expected: the confirm dialog stays open with its code field.
Actual (by the code): SettingsDialog's ResponsiveDialog switches from the Dialog branch (line 69) to the Drawer branch (line 52). These are different element types in the same position, so React remounts all children. DeleteAccountDialog's uncontrolled open state is gone, so it is closed, and CodeConfirmForm is back at its first step.
The same happens to a name or handle typed but not saved (useSavedValue state), and to EmailField's open and attempt state in the middle of an email change.
```

<sub>Reported by: lib-base-ui-1</sub>

---

### B10. nextPath returns a protocol-relative path (`//evil.com`) for `?next=/.//evil.com`

> Latent: not reachable today because every caller puts `/<locale>` in front. Hardening, one line.

**Where:** `src/lib/next-path.ts:9-10`; `src/app/api/signed-in/route.ts:12-18`; `src/proxy.ts:46`; `src/components/auth/sign-in-form.tsx:85-90`

**What's wrong:** `new URL(next, origin)` collapses dot segments, so `/.//evil.com`, `/..//evil.com`, `/%2e//evil.com`, `/a/..//evil.com` and `/./\evil.com` keep this site's origin (the check passes) but come back as the pathname `//evil.com`, which is another site when used as a Location or href. Not exploitable today only because all three callers put `/<locale>` in front (`localePrefix: "always"`, getPathname gives `/en//evil.com`); the function's own promise ("a page on this site, or /") does not hold, and the first caller that uses the result directly is an open redirect.

**Simpler version:**

```
-    return url.origin === origin ? url.pathname + url.search : "/";
+    const onThisSite = url.origin === origin && !url.pathname.startsWith("//");
+    return onThisSite ? url.pathname + url.search : "/";
```

**Net lines removed:** about -1 · **Size:** S

**Changes behaviour:** Yes, only for crafted links: `?next=` values that normalise to a path starting with `//` now open the home page instead of `/<locale>//host` (a 404 today).

**Confidence:** high (confirmed by the verifier)

**Docs:** https://url.spec.whatwg.org/#path-state; https://url.spec.whatwg.org/#path-state (single-dot segments are dropped, empty segments kept)

**Verifier:** Ran /private/tmp/claude-501/s/363104129170/scratchpad/agents/ui-lib/next-path.test.ts from the repo root: 5 fail, each with Expected "https://app.example" / Received "https://evil.com", so nextPath does return `//evil.com` for the dot-segment inputs (src/lib/next-path.ts:9-10). Checked every caller: src/proxy.ts:27 builds `/${locale}${...}`, src/app/api/signed-in/route.ts:15 and sign-in-form.tsx:86-89 go through getPathname with localePrefix "always" (src/i18n/routing.ts:8), so nothing is exploitable today, as the finding says. The function's doc comment (line 2-3) does promise `//evil.com` gives `/`, so the latent hole is real.

**Corrections from verification:** There are four callers, not three: src/components/auth/google-sign-in-button.tsx:30 passes currentNextPath() into googleSignInOptions (src/lib/google-sign-in.ts:15-19), which puts it in `?next=` of /api/signed-in and /<locale>/sign-in; both are re-checked by nextPath later, and a re-check of `//evil.com` gives `/`, so that path is safe too. Severity: latent hardening, not a live open redirect; keep confidence high for the fact, but it is not user-reachable today.

**Corrections on the same finding from another reviewer (`auth-core-4`):** Severity is hardening of a latent hole (the docstring's promise is broken, no user-visible bug today). Medium confidence as an exploitable bug is right; as a fact about the return value it is high.

**Proof:**

```
Test file: /private/tmp/claude-501/s/363104129170/scratchpad/agents/ui-lib/next-path.test.ts (run from the repo root with `bun test <that path>`; needs no database).

import { expect, test } from "bun:test";
import { nextPath } from "src/lib/next-path.ts";
const origin = "https://app.example";
test.each(["/.//evil.com", "/..//evil.com", "/%2e//evil.com", "/a/..//evil.com", "/./\\evil.com"])(
  "nextPath(%p) stays on this site when used as a redirect target",
  (next) => {
    const path = nextPath(new URLSearchParams({ next }), origin);
    expect(new URL(path, origin).origin).toBe(origin);
  },
);

Output (same for each of the 5 cases):
error: expect(received).toBe(expected)
Expected: "https://app.example"
Received: "https://evil.com"
(fail) nextPath("/a/..//evil.com") stays on this site when used as a redirect target
 0 pass
 5 fail
Ran 5 tests across 1 file.

Also printed directly: nextPath(next="/.//evil.com") -> "//evil.com"; getPathname({locale:"en", href:"//evil.com"}) -> "/en//evil.com" (why it is not exploitable today).
```

<sub>Reported by: ui-lib-1, auth-core-4</sub>

---

### B11. The header's language switcher drops the query string, so `?next=` is lost on the sign-in page

> Low impact: nothing in the app links to `/sign-in?next=` today.

**Where:** `src/components/language-switcher.tsx:27`; `src/components/settings/appearance-settings.tsx:86-88`

**What's wrong:** The header link is `getPathname({ href: pathname, locale })`, and next-intl's `usePathname` has no query. The settings language field solves the same switch differently and adds `window.location.search` by hand ("The query keeps this tab open"). On `/en/sign-in?next=/privacy-policy` the header switch opens `/pl/sign-in`, and after signing in the visitor lands on the home page instead of the page they came for. The component's own comment says it switches language "staying on the same page".

**Simpler version:**

```
The page is prerendered, so the query can only be added at click time. In the existing onClick, before startSwitching:
+        event.currentTarget.search = window.location.search;
(covers modifier-clicks too). Better still, let useSwitchingLanguage own the target URL so both call sites build it one way.
```

**Net lines removed:** about -1 · **Size:** S

**Changes behaviour:** Yes: the header switch keeps the query string (`?next=`, and any other), as the settings switch already does.

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://next-intl.dev/docs/routing/navigation#usepathname; https://next-intl.dev/docs/routing/navigation

**Verifier:** src/components/language-switcher.tsx:27 builds the href from next-intl's usePathname() only; the settings language field at src/components/settings/appearance-settings.tsx:86-88 appends window.location.search by hand. LanguageSwitcher is in the layout header (src/app/[locale]/layout.tsx:67), so it shows on /sign-in, and sign-in-form.tsx:86-89 reads `?next=` from the address at submit time, so a switch to /pl/sign-in loses it. Setting `event.currentTarget.search` in onClick works because the anchor's activation reads href after the handler, and React will not reset an unchanged href prop.

**Corrections from verification:** Nothing in src generates a `/sign-in?next=` link today (grep for `next=` finds only comments and readers), so the loss only hits hand-made or external links; confidence medium is right, impact low. The fix also carries over `?error=` on the sign-in page (Google's errorCallbackURL) and any other query, which should be stated as part of the behaviour change. Middle-click and context-menu "open in new tab" do not fire onClick, so those still drop the query.

**Corrections on the same finding from another reviewer (`lib-next-intl-1`):** Reach is narrow: only pages where the header is clickable while a query is present (the full sign-in page; with ?settings= open the dialog covers the header). The one-line fix works because the anchor's default action reads href after the click handlers run and React does not rewrite an unchanged href prop on the re-render that startSwitching causes. Duplicate of app-shell-1.

**Proof:**

```
Not run (no dev server allowed). Repro: 1) signed out, open /en/sign-in?next=%2Fprivacy-policy. 2) Click the language button in the header. 3) The address is /pl/sign-in with no `next`. 4) Sign in: you land on /pl, not /pl/privacy-policy. From code: language-switcher.tsx:27 builds href from `usePathname()` only; compare appearance-settings.tsx:87, which appends `window.location.search`.
```

<sub>Reported by: ui-lib-2, lib-next-intl-1, app-shell-1</sub>

---

### B12. The username backfill can hand out handles the app's own word check refuses

> Per the verifier this is an inexact migration comment plus a one-off data check, not a code change. Listed last for that reason.

**Where:** `drizzle/20261217093457_backfill_usernames/migration.sql:13`; `drizzle/20261217093457_backfill_usernames/migration.sql:16`; `src/server/auth/username.ts:210`

**What's wrong:** The migration's comment says it gives handles "as generateUsername does", but it checks only length and uniqueness. generateUsername also runs isAllowedHandle, and that refuses 15 of the 9000 digit groups for any word pair (obscenity reads them as leetspeak: 4455, 4550-4559, 7117, 7175, 7177, 7717). So about 1 in 600 backfilled accounts gets a handle the validator calls rude. Very low impact: the word lists match exactly, no word pair itself is refused, and none of the 10 local accounts is affected.

**Simpler version:**

```
No code change: the migration has run and should stay as it ran. If production had accounts from before usernames, check once: load every username and run isAllowedHandle on it; redraw the few that fail with generateUsername. Otherwise only the comment is inexact.
```

**Net lines removed:** about 0 · **Size:** S

**Changes behaviour:** No

**Confidence:** medium (confirmed by the verifier)

**Verifier:** Migration (drizzle/20261217093457_backfill_usernames/migration.sql:13-16) exits its loop on length and uniqueness only; draw() in username.ts also requires isAllowedHandle. Re-ran /private/tmp/claude-501/s/363104129170/scratchpad/agents/db/pairs2.ts: 15 digit groups refused (4455, 4550-4559, 7117, 7175, 7177, 7717), 0 of 10 existing handles refused.

**Corrections from verification:** isAllowedHandle is called in draw() at about username.ts:208, not :210 (isTaken starts at :212). In substance this is an inexact migration comment (Docs drift) with a one-off data check, not a code bug: no code change is proposed and a refused handle is only checked on save, so affected accounts keep working.

**Proof:**

```
Scripts in /private/tmp/claude-501/s/363104129170/scratchpad/agents/db/ (pairs.ts, pairs2.ts), run with bun --env-file=.env.local run <file>. They import isAllowedHandle from src/server/auth/handle-check.ts and parse the word lists out of the migration and username.ts.
Output:
lists equal: true true 94 93
pairs that fit: 8495 x9000 = 76455000 refused by isAllowedHandle: 0 []
digit groups refused with gentle_otter: 15 ["4455","4550","4551","4552","4553","4554","4555","4556","4557","4558","4559","7117","7175","7177","7717"]
calm_fox refused: 15
existing handles refused: 0 of 10
```

<sub>Reported by: db-2</sub>

## Built-in replacements

### R1. Proxy rebuilds the browser's origin from forwarded headers; Next already makes same-host proxy redirects relative

**Where:** `src/proxy.ts:7`; `src/proxy.ts:26-31`; `src/proxy.ts:50-62`

**What's wrong:** `browserOrigin()` reads `x-forwarded-host`/`x-forwarded-proto` and checks them against `trustedOrigins` only so the guest-only redirect keeps the browser on the ngrok address. Next's proxy adapter already rewrites a `Location` whose host equals the request's host into a relative path, so a redirect built from `request.url` stays on whatever address the browser is on. next-intl's own middleware redirects (`new URL(path, request.url)` then `NextResponse.redirect`) rely on exactly this, in the same file's fall-through.

**Simpler version:**

```
-import { trustedOrigins } from "@/server/trusted-origins";
...
     return NextResponse.redirect(
-      new URL(
-        `/${locale}${signedInPath(searchParams, origin)}`,
-        browserOrigin(request),
-      ),
+      new URL(`/${locale}${signedInPath(searchParams, origin)}`, request.url),
     );
...
-/** The address the browser opened ... */
-function browserOrigin(request: NextRequest) { ...13 lines... }
```

**Net lines removed:** about 18 (reviewer's first estimate 17) · **Size:** S

**Changes behaviour:** No. On localhost the Location header is already relative today (the absolute URL built by browserOrigin has the request's host, so Next relativises it). Behind ngrok it changes from `https://<tunnel>/en...` to `/en...`, which the browser resolves to the same address. It also removes the only place the proxy trusts forwarded headers.

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/next/dist/server/web/adapter.js:443-458 (Location relativised when redirectURL.host === requestURL.host)`; `node_modules/next/dist/shared/lib/router/utils/relativize-url.js:25-38`; `node_modules/next/dist/server/next-server.js:1223-1236 (proxy.ts runs through this adapter in the Node runtime)`; `node_modules/next-intl/dist/esm/production/middleware/middleware.js (redirects with new URL(path, request.url))`; `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md`

**Verifier:** src/proxy.ts matches the cited lines (7, 26-31, 50-62). node_modules/next/dist/server/web/adapter.js:443-458 (Next 16.5.3) replaces a Location whose host equals the request URL's host with getRelativeURL, and resolve-routes.js:513-521 relativises again against initUrl. I ran /private/tmp/claude-501/s/363104129170/scratchpad/agents/lib-next/redirect.cjs: base=request.url gives 307 "/en?settings=account&error=x"; a foreign base stays absolute. next-intl 4.17.4's middleware builds its redirects with new URL(path, request.url) and only touches the host when `domains` are configured, so the fall-through in the same file already depends on this. Not run behind a real ngrok tunnel.

**Corrections from verification:** Net lines removed is about 18 (import 1, the 4-line new URL(...) collapses to one 78-column line, function + doc comment + blank line 14). One edge case changes and should be stated: when the forwarded origin is NOT in trustedOrigins (e.g. a signed-in cookie presented on a non-canonical host such as a *.vercel.app deployment URL in production), today the redirect goes to NEXT_PUBLIC_ORIGIN; after the change it stays on the host the browser is on. In practice a visitor cannot be signed in on an untrusted origin (Better Auth rejects it), so this is negligible. Same finding as app-shell-2; keep one. Confidence medium is right (no end-to-end tunnel run).

**Corrections on the same finding from another reviewer (`app-shell-2`):** Net is about 18 lines, not 14. Same untrusted-host edge case as noted on lib-next-1 (today falls back to NEXT_PUBLIC_ORIGIN, afterwards stays on the current host). This is a duplicate of lib-next-1 filed under a different group; report once, as a Built-in replacement.

**Proof:**

```
Not a bug; evidence that the built-in exists. Script /private/tmp/claude-501/s/363104129170/scratchpad/agents/lib-next/redirect.cjs calls Next 16.5.3's own proxy adapter with request url `https://localhost:3000/en/sign-in?error=x` (what the proxy sees behind ngrok) and x-forwarded-host `example.ngrok.app`:

$ node redirect.cjs $PWD/node_modules/next
base = request.url -> 307 "/en?settings=account&error=x"
base = other origin (today, behind ngrok) -> 307 "https://example.ngrok.app/en?settings=account&error=x"

Not run behind a real ngrok tunnel (no dev server was running and I may not start one), hence medium.
```

<sub>Reported by: lib-next-1, app-shell-2</sub>

---

### R2. Turning Set-Cookie into a Cookie header is hand-written three times; Better Auth exports applySetCookies

> Not needed in `actions.ts` if concept rework 1 lands (the code there goes away); the two test helpers still gain.

**Where:** `src/server/auth/actions.ts:198-202`; `src/test/sign-in.ts:35-39`; `src/test/google.ts:54-68`; `src/test/google.ts:104`; `src/test/google.ts:110`

**What's wrong:** signInAgain, the test helper signIn and the Google test helper's `withCookies` each split Set-Cookie headers and join `name=value` pairs by hand. `better-auth/cookies` exports `applySetCookies(target, setCookieValues)`, documented in its types as merging Set-Cookie values into a Cookie header 'for single-request proxy, middleware, and test contexts'.

**Simpler version:**

```
import { applySetCookies } from "better-auth/cookies";

// actions.ts signInAgain, and test/sign-in.ts signIn
const fresh = new Headers();
applySetCookies(fresh, signIn.headers.getSetCookie());
return { headers: fresh };

// test/google.ts: delete withCookies (15 lines); keep one Headers jar
const jar = new Headers();
applySetCookies(jar, start.headers.getSetCookie());
... headers: { Cookie: jar.get("cookie") ?? "" } ...
applySetCookies(jar, callback.headers.getSetCookie());
return { location, cookie: jar.get("cookie") ?? "" };
```

**Net lines removed:** about 11 (reviewer's first estimate 14) · **Size:** S

**Changes behaviour:** No. Checked: for a real sign-in response both give the identical header, and `auth.api.getSession` accepts it (/private/tmp/claude-501/s/363104129170/scratchpad/agents/auth-core/cookies.test.ts, 1 pass).

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/better-auth/dist/cookies/cookie-utils.d.mts:58-66`; `node_modules/better-auth/dist/cookies/cookie-utils.mjs:188-192`; `node_modules/better-auth/dist/cookies/index.d.mts:121 (exported from better-auth/cookies)`

**Verifier:** applySetCookies exists in the installed better-auth 1.7.30 (dist/cookies/cookie-utils.mjs:188-192, exported at dist/cookies/index.d.mts:121; typed `(target: Headers, setCookieValues: Iterable<string>)`), and merges into an existing cookie header, so it can replace the withCookies jar. Both reviewers' equality tests pass, and I ran the whole Google flow with it as the jar (/private/tmp/claude-501/s/363104129170/scratchpad/agents/verify-auth/google-jar.test.ts: header identical to the hand-built one after the start request, callback accepted, getSession signs in). The three hand-written spots are at the cited lines.

**Corrections from verification:** Net is nearer 10-12 than 14 once the import lines are counted. It parses and re-encodes values (encodeURIComponent) rather than copying them raw; identical for Better Auth's own cookies. Duplicate of lib-better-auth-4: merge.

**Corrections on the same finding from another reviewer (`lib-better-auth-4`):** Net nearer 10-12 with imports. Duplicate of auth-core-5: merge.

<sub>Reported by: auth-core-5, lib-better-auth-4</sub>

---

### R3. Three hand-written "does a row exist" queries are Drizzle's db.$count

**Where:** `src/server/auth/username.ts:215`; `src/server/auth/mailbox-taken.ts:7`; `src/server/auth/sign-in-methods.ts:17`

**What's wrong:** isTaken, mailboxTaken and hasGoogleSignIn each build select({ id }).from().where().limit(1), destructure the first row and compare it with undefined. Drizzle 1.0.0-rc.6 has db.$count(table, filter) for this.

**Simpler version:**

```
// username.ts: isTaken goes away
if ((await db.$count(users, eq(users.username, username))) === 0) return username;

// mailbox-taken.ts
export async function mailboxTaken(email: string, exceptUserId?: string) {
  const mailbox = eq(users.emailCanonical, canonicalEmail(email));
  return (await db.$count(users, and(mailbox, exceptUserId ? ne(users.id, exceptUserId) : undefined))) > 0;
}

// sign-in-methods.ts
return (await db.$count(accounts, and(eq(accounts.userId, userId), eq(accounts.providerId, "google")))) > 0;

Checked against the local database: $count works with eq and with and(..., undefined).
```

**Net lines removed:** about 12 · **Size:** S

**Changes behaviour:** No. count(*) in place of LIMIT 1; the filters hit unique indexes (username, email_canonical) or accounts_userId_idx, so at most a few rows are counted.

**Confidence:** high (confirmed by the verifier)

**Docs:** https://orm.drizzle.team/docs/select#count; `node_modules/drizzle-orm/pg-core/async/db.d.ts:206`; https://orm.drizzle.team/docs/query-utils

**Verifier:** db.$count(source, filters?: SQL) exists in drizzle-orm 1.0.0-rc.6 (node_modules/drizzle-orm/pg-core/async/db.d.ts:206; count.js builds `select count(*) from … where …` and maps to a number). Both https://orm.drizzle.team/docs/select and /docs/query-utils document $count (fetched, both pages mention it). The three sites are as described (username.ts isTaken, mailbox-taken.ts:8-18, sign-in-methods.ts:17-22). and(..., undefined) returns SQL, accepted by `filters`. Behaviour is the same booleans; count(*) over a unique-index or userId-index filter.

**Corrections from verification:** Duplicate of lib-drizzle-1. isTaken is at username.ts:212-219 in the current file. Net about 12 holds.

<sub>Reported by: db-3, lib-drizzle-1</sub>

---

### R4. `useInBrowser` re-implements `useHydrated` from @wrksz/themes

**Where:** `src/components/settings/session-row.tsx:22`

**What's wrong:** session-row.tsx hand-writes a `useSyncExternalStore(subscribe, () => true, () => false)` hydration flag (lines 22-30). The installed @wrksz/themes 2.1.2 exports the same hook, byte for byte the same logic, as `useHydrated` from `@wrksz/themes/client`, which the app already imports elsewhere.

**Simpler version:**

```
- import { useState, useSyncExternalStore, useTransition } from "react";
+ import { useHydrated } from "@wrksz/themes/client";
+ import { useState, useTransition } from "react";
- const subscribe = () => () => {};
- /** `false` on the server and while hydrating, then `true`: ... */
- const useInBrowser = () => useSyncExternalStore(subscribe, () => true, () => false);
  ...
- const inBrowser = useInBrowser();
+ // `false` on the server and while hydrating: days need the browser's time zone
+ const inBrowser = useHydrated();
```

**Net lines removed:** about 8 · **Size:** S

**Changes behaviour:** No

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/@wrksz/themes/dist/hooks/use-hydrated.js`; `node_modules/@wrksz/themes/dist/client.d.ts`; `node_modules/@wrksz/themes/AGENTS.md ('useHydrated can gate theme-dependent UI')`; https://themes.wrksz.dev/llms.txt

**Verifier:** session-row.tsx:22-30 is `useSyncExternalStore(subscribe, () => true, () => false)`. node_modules/@wrksz/themes/dist/hooks/use-hydrated.js (2.1.2) is the same three functions, exported as useHydrated from @wrksz/themes/client (dist/client.d.ts), which the app already imports in theme-switcher.tsx and use-switch-theme.ts. session-row.tsx is already a client component.

**Corrections from verification:** Net about 8 holds. One cost to state: a session row's time-zone gate would depend on a theming package for a generic hook.

<sub>Reported by: lib-misc-3</sub>

---

### R5. Banner texts go through a per-language `i18n.messages` override where `ConsentBanner` has text props

**Where:** `src/components/consent/consent.tsx:42-50`; `src/components/consent/consent.tsx:55`

**What's wrong:** To set three banner strings, `Consent` builds an `i18n: { messages: { [language]: { common: {...}, cookieBanner: {...} } } }` object keyed by the current locale. `ConsentBanner` takes `description`, `acceptButtonText` and `rejectButtonText` directly, and the page already passes them in the page's language. The banner is the only c15t surface mounted (no `ConsentDialog`), so nothing else reads `common.acceptAll` / `common.rejectAll`.

**Simpler version:**

```
      options={{
        consentCategories: [...],
        legalLinks: { privacyPolicy: { href: `/${language}/legal/privacy` } },
-       i18n: {
-         messages: {
-           [language]: {
-             // Shorter than c15t's own labels, which don't fit in Polish
-             common: { acceptAll: t("accept"), rejectAll: t("reject") },
-             cookieBanner: { description: t("description") },
-           },
-         },
-       },
      }}
...
-     <ConsentBanner legalLinks={["privacyPolicy"]} />
+     <ConsentBanner
+       legalLinks={["privacyPolicy"]}
+       description={t("description")}
+       // Shorter than c15t's own labels, which don't fit in Polish
+       acceptButtonText={t("accept")}
+       rejectButtonText={t("reject")}
+     />
```

**Net lines removed:** about 3 · **Size:** S

**Changes behaviour:** No with today's rules: every rule in the list has `prompt: 'choice'` or `'none'`. One difference to know: the `description` prop also replaces the text of a `notice` prompt, while the i18n key `cookieBanner.description` does not, so it would matter only if a rule with `prompt: 'notice'` is added later. Not rendered in a browser by me; props confirmed in the installed types.

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/c15t/docs/frameworks/next/components/consent-banner.md (Props table: description, acceptButtonText, rejectButtonText)`; `node_modules/c15t/docs/frameworks/next/translations.md ("Change one banner's copy": the props replace the text in every language, so pass values in the page's language)`; `node_modules/@c15t/react/dist-types/components/prompt/prompt.d.ts:50,62`; https://c15t.com/docs/frameworks/next/translations

**Verifier:** consent.tsx:42-50 and :55 are as described. ConsentBanner has description, acceptButtonText and rejectButtonText in node_modules/@c15t/react/dist-types/components/prompt/prompt.d.ts:44-62 and in node_modules/c15t/docs/frameworks/next/translations.md:92-97 ("Change one banner's copy"), which says to pass values in the page's language. In dist/components/prompt/prompt.js the props are passed as children of the description and buttons, so they replace the resolved copy. No ConsentDialog or other c15t surface reading common.acceptAll / rejectAll is mounted (only ConsentBanner, ConsentDialogLink and the hook-based ConsentDialogToSettings). The notice caveat is right: resolvePromptCopy in @c15t/core/dist/libs/consent-copy.js uses noticeDescription before description for a notice prompt, while the prop replaces both; no configured rule has a notice prompt. Net 3 lines is right (10 removed, 7 added).

**Corrections from verification:** Not rendered in a browser by me either, so confidence stays medium. Duplicate of lib-c15t-3.

<sub>Reported by: consent-2, lib-c15t-3</sub>

---

### R6. useRedirectError strips ?error= by hand while nuqs is already mounted for exactly this

> Only if nuqs stays (see Worth reconsidering).

**Where:** `src/hooks/use-redirect-error.ts:1`; `src/hooks/use-redirect-error.ts:10-21`

**What's wrong:** The hook reads `error` with Next's useSearchParams, then builds a URL, deletes two keys and calls history.replaceState itself. The site already wraps every page in NuqsAdapter, and useQueryStates reads the key and clears both keys in one call (setter(null) clears every key the hook manages). Not run: I checked it against the nuqs source only.

**Simpler version:**

```
import { parseAsString, useQueryStates } from "nuqs";

const errorParams = { error: parseAsString, error_description: parseAsString };

export function useRedirectError() {
  const [{ error }, setParams] = useQueryStates(errorParams);
  const [shown, setShown] = useState(error);

  useEffect(() => {
    if (error === null) return;
    setShown(error);
    setParams(null); // replaceState, shallow: both keys leave the address
  }, [error, setParams]);

  return shown;
}
```

**Net lines removed:** about 3 (reviewer's first estimate 4) · **Size:** S

**Changes behaviour:** No for users. Two internal differences: nuqs writes the URL about 50 ms later (its default throttle), and it writes history state as null instead of keeping it. The second is harmless here: an entry carrying ?error= is always a fresh document load after a redirect from Google or the proxy, so it never holds `openedSettings`, and Next's patched replaceState re-adds its own keys. The line-19 comment about keeping the entry's state would go.

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://nuqs.dev/docs/batching; https://nuqs.dev/docs/options; `node_modules/nuqs/dist/impl.app-DV95crWs.js (updateUrl: `updateMethod.call(history, null, historyUpdateMarker, url)`)`; `node_modules/next/dist/client/components/app-router.js:128-140 (copyNextJsInternalHistoryState)`

**Verifier:** Checked against nuqs 2.10.3 source: useQueryStates' setter with null clears every managed key (node_modules/nuqs/dist/index.js:581), the default is shallow replaceState, and the Next adapter calls history.replaceState(null, marker, url) (impl.app-DV95crWs.js:59-61), which Next's patched replaceState completes with its own keys (app-router.js:128-140, 302-311). NuqsAdapter already wraps every page (layout.tsx:61) and both callers are already inside <Suspense>. The claim that an entry with ?error= never holds `openedSettings` holds: it is always a fresh document load after Google's or the proxy's redirect. `shown` is kept in state, so the message stays after the key is cleared. Not run; medium confidence is right.

**Corrections from verification:** Net is about -2 to -4 lines (import + params const added, URL building removed). One more internal difference, in the proposal's favour: today's `replaceState(window.history.state, ...)` (use-redirect-error.ts:20) passes Next's own `__NA` marker, so Next's patched replaceState skips its router sync (app-router.js:302-306): useSearchParams and the router's canonicalUrl keep `?error=`, and a later refresh() from a Server Action can write it back to the address. nuqs's null state goes through the sync, so the router then agrees with the address bar. This was read from source, not reproduced. The finding conflicts in direction with lib-nuqs-2/settings-ui-8 (drop nuqs); adopt only one. If nuqs is dropped instead, the same fix is `replaceState(null, "", url)` here.

<sub>Reported by: lib-nuqs-1</sub>

---

### R7. useCountdown's timer is next-intl's useNow({ updateInterval })

> Optional: the verifier found the gain small once the one-second label glitch is handled.

**Where:** `src/hooks/use-countdown.ts:1-19`; `src/components/auth/new-code-button.tsx:30`

**What's wrong:** The hook keeps its own `now` state, layout effect and interval. next-intl 4.17.4 (already loaded on every page) ships `useNow({ updateInterval })`, which is the same ticking clock. No `now` is configured in src/i18n/request.ts, so it starts from the browser's clock at mount.

**Simpler version:**

```
import { useNow } from "next-intl";
export function useCountdown(until: number | undefined) {
  const now = useNow({ updateInterval: 1000 }).getTime();
  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}
```

**Net lines removed:** about 12 · **Size:** S

**Changes behaviour:** Yes, slightly, which is why this is optional: (1) when a new code is sent while the button is mounted, `now` can be up to 1 s old, so the label can read 21 s for a moment (the current layout effect exists to prevent exactly that; `key={resendAt}` on NewCodeButton would avoid it at two call sites); (2) the interval keeps ticking after 0 while the code step is open, one re-render of the button per second.

**Confidence:** low (confirmed by the verifier)

**Docs:** https://next-intl.dev/docs/usage/dates-times; `node_modules/use-intl/dist/esm/development/react-ADPMk5LB.js:113-127`

**Verifier:** useNow({ updateInterval }) exists in the installed version: node_modules/use-intl/dist/esm/development/react-ADPMk5LB.js:113-127, documented at https://next-intl.dev/docs/usage/dates-times (updateInterval present on the page). No `now` is set in src/i18n/request.ts and NextIntlClientProviderServer passes `now ?? await getConfigNow()` (undefined), so useNow starts from the browser clock at mount. The replacement is 5 lines vs 19 and the finding states both behaviour changes honestly (up to 1 s stale `now` when resendAt changes while mounted; interval keeps ticking after 0). It is correctly marked optional.

**Corrections from verification:** NewCodeButton has three call sites, not two (sign-in-form.tsx:120, code-confirm-form.tsx:107, change-email-dialog.tsx:192), so the `key={resendAt}` mitigation costs three edits. Without it the label can read one second high (e.g. 21 s) right after 'Send a new code', which the current layout effect exists to prevent (use-countdown.ts:7); with that visible regression or three extra keys, the gain is small. Net about -13 without keys.

<sub>Reported by: settings-ui-5</sub>

## Reuse

Little here. The app has few repeated shapes, and the candidates that looked like reuse turned out to be one concept each (see K1) or two lookalike call sites.

### U1. Google's sign-up language is checked with a one-off zod chain; the same file uses `localeOrDefault` twice for the same job

**Where:** `src/server/auth/index.ts:196`; `src/i18n/routing.ts:13`

**What's wrong:** `z.enum(routing.locales).catch(routing.defaultLocale).parse(x)` in `mapProfileToUser` is 'x if it is one of our languages, else the default', which is exactly `localeOrDefault`, already used at lines 237 and 249 of the same file. Its parameter only needs widening to `unknown`, which next-intl's `hasLocale(locales, candidate: unknown)` already accepts.

**Simpler version:**

```
// routing.ts
- export function localeOrDefault(value: string | null | undefined): Locale {
+ export function localeOrDefault(value: unknown): Locale {

// index.ts
- locale: z
-   .enum(routing.locales)
-   .catch(routing.defaultLocale)
-   .parse((await getOAuthState())?.locale),
+ locale: localeOrDefault((await getOAuthState())?.locale),
(zod stays for `validator: { input: z.enum(routing.locales) }` at line 160, which needs a schema.)
```

**Net lines removed:** about 3 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/use-intl/dist/esm/production/core-7Xe1Euv5.d.ts:201 (hasLocale takes `candidate: unknown`)`; https://zod.dev/api.md; https://next-intl.dev/blog/nextjs-root-params

**Verifier:** index.ts:196-199 is `z.enum(routing.locales).catch(routing.defaultLocale).parse(...)`; localeOrDefault (routing.ts:13-15) does the same with hasLocale, whose signature is `hasLocale(locales, candidate: unknown)` (node_modules/use-intl/dist/esm/production/core-7Xe1Euv5.d.ts:201), so widening the parameter to unknown type-checks and the two existing callers (index.ts:237, 249) are unaffected. z is still needed at index.ts:160.

<sub>Reported by: lib-misc-6, lib-next-intl-2</sub>

## Simplifications

### S1. parseChange re-checks what Better Auth's endpoint already checks

**Where:** `src/server/auth/actions.ts:318-322`; `src/server/auth/actions.ts:337-338`; `src/server/auth/actions.ts:347-348`

**What's wrong:** `parseChange` checks `typeof code === "string"` before calling `auth.api`, but Better Auth validates the body itself and throws an APIError (`VALIDATION_ERROR`, 400), which `codeErrorFor` already turns into the same `"error"`. The sibling actions `deleteAccountWithCode` and `disconnectGoogleWithCode` pass `code` straight through, so the same input is handled two ways. Only the email check (`emailAddress`, with its 254 cap) adds anything.

**Simpler version:**

```
Delete parseChange and parse the address inline in the two actions:

const email = emailAddress.safeParse(pendingEmail);
if (!email.success) return { error: "error" };
return requestEmailChange(await headers(), email.data, currentCode);
```

**Net lines removed:** about 5 (reviewer's first estimate 4) · **Size:** S

**Changes behaviour:** No: a non-string code still answers `{ error: "error" }`, now from Better Auth's own check (PROBE 5 in the probe file: `threw true 400 { message: "[body.otp] Invalid input: expected string, received number", code: "VALIDATION_ERROR" }`).

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/better-auth/dist/plugins/email-otp/routes.mjs:573-576`; `node_modules/better-auth/dist/plugins/email-otp/routes.mjs:640-643`

**Verifier:** PROBE 5 reproduced: a non-string otp makes auth.api throw an APIError (isAPIError true, 400, VALIDATION_ERROR), which codeErrorFor -> toCodeError maps to "error" (src/lib/email-code.ts:35-36), the same answer parseChange gives. Both paths reach the validation: requestEmailChange calls the endpoint first; confirmEmailChange reads the session, then calls changeEmailEmailOTP inside the try. deleteAccountWithCode and disconnectGoogleWithCode already pass `code` straight through.

**Corrections from verification:** Net about 5-6 (the function, its comment and a blank line go; the two call sites stay two lines each).

<sub>Reported by: auth-core-7</sub>

---

### S2. SiteHeader's `className` prop has one caller, which passes a class the header already has

**Where:** `src/components/site-header.tsx:3`; `src/components/site-header.tsx:13-16`; `src/components/site-header.tsx:49-52`; `src/app/[locale]/layout.tsx:64`

**What's wrong:** The only caller passes `className="justify-between bg-background"`. `bg-background` is already in SiteHeader's own classes, and `justify-between` is the one real addition, so the prop, the `cn()` call and its import are an option nobody varies.

**Simpler version:**

```
site-header.tsx:
-import { cn } from "cn";
-export function SiteHeader({ className, children }: PropsWithChildren<{ className?: string }>) {
+export function SiteHeader({ children }: PropsWithChildren) {
 ...
-      className={cn("sticky top-0 ... data-hidden:not-focus-within:-translate-y-full", className)}
+      className="sticky top-0 ... justify-between ... data-hidden:not-focus-within:-translate-y-full"
layout.tsx:
-<SiteHeader className="justify-between bg-background">
+<SiteHeader>
```

**Net lines removed:** about 7 (reviewer's first estimate 6) · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Verifier:** SiteHeader has exactly one caller (layout.tsx:64) passing className="justify-between bg-background"; bg-background is already in the header's own class string (site-header.tsx:50), so justify-between is the only real addition. Moving it into the string and dropping the prop, cn() and its import keeps the rendered classes identical.

**Corrections from verification:** Net is about 7 lines (import 1, signature 4 lines to 1, cn(...) wrapper 4 lines to 1).

<sub>Reported by: app-shell-4</sub>

---

### S3. The Postgres pool and Redis client are built by hand where the libraries build them

**Where:** `src/server/db/index.ts:3`; `src/server/db/index.ts:7`; `src/server/auth/secondary-storage.ts:4`; `src/server/auth/secondary-storage.ts:26`

**What's wrong:** db/index.ts imports Pool and constructs it only to hand it to drizzle and attachDatabasePool; drizzle's node-postgres driver makes the pool itself from `connection` and exposes it as db.$client. secondary-storage.ts passes the two Upstash variables that Redis.fromEnv reads by those exact names, and wraps `set` in an async function whose result the interface does not need. Small, but each is a line or two of plumbing.

**Simpler version:**

```
// db/index.ts
export const db = drizzle({ connection: process.env.DATABASE_URL, relations: ... });
// Releases idle connections before a Vercel function suspends
attachDatabasePool(db.$client);

// secondary-storage.ts
const redis = Redis.fromEnv({ automaticDeserialization: false });
...
set: (key, value, ttl) => redis.set(prefix(key), value, ttl ? { ex: ttl } : undefined),

`delete` must keep its wrapper: redis.del returns a number, which SecondaryStorage's delete type does not accept. The rest of the file already matches Better Auth's documented Upstash example (getdel, multi with incr and expire NX); there is no official Upstash storage package, only an ioredis one.
```

**Net lines removed:** about 8 (reviewer's first estimate 6) · **Size:** S

**Changes behaviour:** No. Redis.fromEnv also falls back to KV_REST_API_URL / KV_REST_API_TOKEN and warns instead of throwing when a variable is missing; env.ts already requires both.

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/drizzle-orm/node-postgres/driver.d.ts`; `node_modules/@upstash/redis/nodejs.d.ts:269`; https://better-auth.com/docs/concepts/database.md; `node_modules/@better-auth/core/dist/db/type.d.mts:148`; https://orm.drizzle.team/docs/get-started-postgresql

**Verifier:** drizzle's node-postgres driver builds `new pg.Pool({ connectionString })` from `connection` or a string and sets db.$client (node_modules/drizzle-orm/node-postgres/driver.js:26-37; driver.d.ts:20 types $client as Pool when no client is passed). Redis.fromEnv reads UPSTASH_REDIS_REST_URL / _TOKEN first, takes the rest of the config (nodejs.mjs:296-313, nodejs.d.ts:269). SecondaryStorage.set returns Awaitable<void | null | unknown> and delete Awaitable<void | null | string> (@better-auth/core/dist/db/type.d.mts:172-189), so set can return redis.set's result and delete must keep its wrapper, as stated. env.ts:6-10 requires all three variables; env.d.ts types process.env from it, so `connection: process.env.DATABASE_URL` type-checks as string. src/test/preload.ts does not fake @upstash/redis.

**Corrections from verification:** Net is nearer 8 (db/index.ts -3, Redis constructor -3 while keeping the automaticDeserialization comment, set -2). The db half duplicates lib-drizzle-2.

<sub>Reported by: db-6, lib-drizzle-2</sub>

---

### S4. `dark: colors` in the consent theme is redundant; c15t already applies `colors` in dark mode

**Where:** `src/components/consent/consent.tsx:12-21`

**What's wrong:** The `colors` constant exists only so the same object can be passed twice, as `colors` and `dark`. c15t's docs say every colour set in `colors` also applies in dark mode unless `dark` sets it, and the generated CSS is byte-for-byte the same with and without `dark` (checked with `generateThemeCSS` from the installed @c15t/react: /private/tmp/claude-501/s/363104129170/scratchpad/agents/consent/theme.ts prints `identical: true`).

**Simpler version:**

```
-// In place of c15t's blue. Our variables already change with the theme, so dark uses the same ones
-const colors = {
-  primary: "var(--primary)",
-  primaryHover: "color-mix(in oklab, var(--primary) 80%, transparent)",
-  textOnPrimary: "var(--primary-foreground)",
-};
-
 const theme = defineTheme({
-  colors,
-  dark: colors,
+  // In place of c15t's blue. Our variables change with the theme, and c15t uses `colors` in dark mode too
+  colors: {
+    primary: "var(--primary)",
+    primaryHover: "color-mix(in oklab, var(--primary) 80%, transparent)",
+    textOnPrimary: "var(--primary-foreground)",
+  },
   radius: { ... },
 });
```

**Net lines removed:** about 3 · **Size:** S

**Changes behaviour:** No. The CSS `ConsentTheme` writes is identical.

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/c15t/docs/customization/dark-mode.md ("Set your own dark colors": "Every color you set in colors also applies in dark mode, unless dark sets it too")`; https://c15t.com/docs/customization/dark-mode

**Verifier:** consent.tsx:12-21 is as described. node_modules/c15t/docs/customization/dark-mode.md:81-83 states every colour in `colors` also applies in dark mode unless `dark` sets it. Ran /private/tmp/claude-501/s/363104129170/scratchpad/agents/consent/theme.ts: prints `identical: true`, and the dark selector block carries the same --c15t-primary, --c15t-primary-hover and --c15t-text-on-primary values. Net 3 lines is right.

**Corrections from verification:** Duplicate of lib-c15t-2.

<sub>Reported by: consent-3, lib-c15t-2</sub>

---

### S5. The "no emails from development" branch is written twice, once per email

**Where:** `src/server/email/code-email.tsx:27`; `src/server/email/email-changed-email.tsx:26`; `src/server/email/index.ts:7`

**What's wrong:** Each email file starts with its own `if (process.env.NODE_ENV === "development") { console.log(...); return; }`, and a third email would need a third copy. `sendEmail` is the seam every email already goes through, and it could print the email there.

**Simpler version:**

```
// src/server/email/index.ts
import { render, toPlainText } from "react-email";

export const sendEmail = async (email: Email) => {
  // No emails from development: they're printed in the terminal running `bun dev`
  if (process.env.NODE_ENV === "development") {
    console.log(`To ${email.to}:\n${toPlainText(await render(email.react))}`);
    return;
  }
  ...
};

Then delete lines 27-31 of code-email.tsx and 26-30 of email-changed-email.tsx.
```

**Net lines removed:** about 4 (reviewer's first estimate 5) · **Size:** S

**Changes behaviour:** Development only: the terminal shows the whole email as text (title, description, code) in place of the one line `sign-in code for a@b.c: 123456`, and the changed-address notice shows the address partly hidden, as the real email does. The templates and their translations now also run in development. Nothing changes in production.

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/react-email/dist/index.d.mts:26 (re-exports @react-email/render)`; `node_modules/@react-email/render/dist/node/index.d.mts:44 (toPlainText) and :52 (render)`; https://react.email/docs/utilities/render

**Verifier:** Both dev branches exist as cited (code-email.tsx:27-31, email-changed-email.tsx:26-30) and sendEmail (email/index.ts:7) is the one seam both go through. `render` and `toPlainText` are exported by react-email 6 (node_modules/react-email/dist/index.d.mts:26 re-exports @react-email/render; node/index.d.mts:44 and :50). Tests are unaffected: bun test runs with NODE_ENV=test and mocks sendCodeEmail. The dev-only behaviour change is stated.

**Corrections from verification:** Net is about 4, not 5 (10 lines out, 5 lines plus an import in). render is at index.d.mts:50, not :52. In dev the terminal line loses the purpose key and the changed-address notice shows the masked address only; both stated.

<sub>Reported by: email-2</sub>

---

### S6. Suspense around ConnectError in the Google row guards nothing

**Where:** `src/components/settings/google-sign-in-method.tsx:4`; `src/components/settings/google-sign-in-method.tsx:42-45`; `src/app/[locale]/layout.tsx:78-80`

**What's wrong:** The comment says ConnectError reads the URL so it can't be in the static shell. But GoogleSignInMethod only renders under AccountSettings, which awaits the signed-in user (request data) and is already inside the layout's `<Suspense>` around SettingsDialog, so it is never part of the static shell. The same guard in google-sign-in-button.tsx is needed, since the sign-in page is static.

**Simpler version:**

```
- {/* Reads the URL, so it can't be part of the page's static shell */}
- <Suspense>
-   <ConnectError email={email} />
- </Suspense>
+ <ConnectError email={email} />
and drop Suspense from the react import.
```

**Net lines removed:** about 3 · **Size:** S

**Changes behaviour:** No

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/next/dist/docs/app/api-reference/functions/use-search-params.md`

**Verifier:** GoogleSignInMethod is used only by SignInMethodsSettings (sign-in-methods-settings.tsx:44), which is rendered only by AccountSettings (account-settings.tsx:28) after `await getCurrentUser()` (request data), and AccountSettings is passed as `account` inside the layout's <Suspense> around SettingsDialog (src/app/[locale]/layout.tsx:78-80). So ConnectError's useSearchParams already sits under a Suspense boundary and behind request-time data; it can never be in the static shell, and on the client useSearchParams does not suspend. The inner <Suspense> at google-sign-in-method.tsx:43-45 and its comment guard nothing. The one in google-sign-in-button.tsx:55-57 is needed (static sign-in page). Not proven by a build (not allowed), so medium confidence is right.

**Corrections from verification:** The hook's own doc line (use-redirect-error.ts:7, 'render it inside <Suspense>') stays true, but the boundary is then the distant one in the layout; a short comment is not needed, just be aware. Net -3 is right.

<sub>Reported by: settings-ui-6</sub>

---

### S7. ResponsiveDialogFooter picks between DrawerClose and DialogClose, which are the same Base UI component

**Where:** `src/components/responsive-dialog.tsx:19`; `src/components/responsive-dialog.tsx:108`; `src/components/responsive-dialog.tsx:115`

**What's wrong:** In @base-ui/react 1.9.0 Drawer.Close is literally Dialog.Close (`export const DrawerClose = DialogClose`), and both wrappers only add a data-slot. Choosing one by isMobile does nothing.

**Simpler version:**

```
- import { Drawer, DrawerClose, DrawerContent, ... }
+ import { Drawer, DrawerContent, ... }
- const Close = isMobile ? DrawerClose : DialogClose;
- <Close render={<Button variant="outline" />}>{t("cancel")}</Close>
+ <DialogClose render={<Button variant="outline" />}>{t("cancel")}</DialogClose>
```

**Net lines removed:** about 2 · **Size:** S

**Changes behaviour:** No. The Cancel button's data-slot on mobile becomes "dialog-close" instead of "drawer-close"; nothing in src selects on either.

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/@base-ui/react/drawer/close/DrawerClose.mjs`; `node_modules/@base-ui/react/docs/react/components/drawer.md (line 284)`; https://base-ui.com/react/components/drawer.md

**Verifier:** node_modules/@base-ui/react/drawer/close/DrawerClose.mjs (v1.9.0) is `export const DrawerClose = DialogClose;`. The wrappers differ only in data-slot (drawer.tsx:62-64), and nothing in src selects on `drawer-close` or `dialog-close`. Removing the import at responsive-dialog.tsx:19 and the choice at line 108 saves 2 lines with the same behaviour.

**Corrections from verification:** Small readability cost: a DialogClose inside the drawer footer may puzzle a reader, so a short comment ("Drawer.Close is Dialog.Close") would eat one of the two lines. DrawerClose then has no importer and would join the unused exports of drawer.tsx.

<sub>Reported by: lib-base-ui-2</sub>

---

### S8. Badge uses useRender and mergeProps for a `render` prop nobody passes

> Moved here from Server/client by the verifier: both callers are client files, so nothing changes on the server. Stock shadcn code, so a suggestion under AGENTS.md step 5.

**Where:** `src/components/ui/badge.tsx:1`; `src/components/ui/badge.tsx:33`; `src/components/settings/session-row.tsx:104`; `src/components/settings/google-sign-in-method.tsx:36`

**What's wrong:** Both uses are `<Badge variant="neutral">text</Badge>`. The useRender hook is the only reason the file needs "use client". This is shadcn's stock badge, so the change is a suggestion under AGENTS.md step 5.

**Simpler version:**

```
function Badge({ className, variant = "default", ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" data-variant={variant} className={cn(badgeVariants({ variant }), className)} {...props} />;
}
// drop "use client" and the mergeProps and useRender imports
```

**Net lines removed:** about 10 · **Size:** S

**Changes behaviour:** No for current uses: same element, classes, data-slot and data-variant. Badge can no longer render as another element through `render` (e.g. a link badge).

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://base-ui.com/react/utils/use-render.md; `node_modules/@base-ui/react/docs/react/utils/use-render.md`

**Verifier:** src/components/ui/badge.tsx:33-53 uses useRender and mergeProps; the only uses are session-row.tsx:104 and google-sign-in-method.tsx:36, both `<Badge variant="neutral">text</Badge>`, and no caller passes `render`. useRender's `state` yields data-slot and data-variant, which the sketch sets by hand, so the output is the same. About 10 lines saved.

**Corrections from verification:** Wrong group: both callers are "use client" files (session-row.tsx:1, google-sign-in-method.tsx:1), so dropping the directive from badge.tsx changes nothing about what renders on the server or ships to the browser today. It is a Simplification (or Worth reconsidering, since it trims a stock shadcn option under AGENTS.md step 5), worth about 10 lines only. Removing `render` also leaves the `[a]:hover:` classes in the variants without a use.

<sub>Reported by: lib-base-ui-4</sub>

---

### S9. Hand-written useMemo in two ui components, with React Compiler on

> Only the `drawer.tsx` memo is a clean unwrap; the `field.tsx` one is covered under Server/client.

**Where:** `src/components/ui/field.tsx:218`; `src/components/ui/drawer.tsx:36`

**What's wrong:** next.config.ts sets `reactCompiler: true`, which memoizes these values itself; the two `useMemo` calls (shadcn's stock code) are the only hand memoization left in src. In field.tsx the memo wraps the `errors` list branch, and no caller in the repo passes `errors` (all 16 uses pass children), so that branch is also unused stock code.

**Simpler version:**

```
// drawer.tsx
- const contextValue = React.useMemo(
-   () => ({ hasSnapPoints, modal, hideSwipeHandle, swipeDirection }),
-   [hasSnapPoints, modal, hideSwipeHandle, swipeDirection],
- );
+ const contextValue = { hasSnapPoints, modal, hideSwipeHandle, swipeDirection };

// field.tsx FieldError: either unwrap the useMemo (same body as a plain block), or, since nothing passes `errors`, reduce to
  if (!children) return null;
  return <div role="alert" ...>{children}</div>;
Note AGENTS.md step 5 limits edits in src/components/ui to what Base UI's docs justify, so this needs the user's OK.
```

**Net lines removed:** about 3 (reviewer's first estimate 5) · **Size:** S

**Changes behaviour:** No for unwrapping the memos. Dropping the unused `errors` prop (about 25 more lines) removes a shadcn API nobody calls.

**Confidence:** low (confirmed by the verifier)

**Docs:** https://react.dev/reference/react/useMemo.md ('React Compiler automatically memoizes values and functions, reducing the need for manual useMemo calls'); https://react.dev/learn/react-compiler; `node_modules/next/dist/docs/01-app/03-api-reference/05-config/01-next-config-js/reactCompiler.md`

**Verifier:** next.config.ts:55 has reactCompiler: true; the only useMemo calls in src are ui/field.tsx:218 and ui/drawer.tsx:36; no caller passes `errors=` to FieldError (grep finds none).

**Corrections from verification:** Only the drawer part is a clean unwrap (net 3). In field.tsx the memo callback has three early returns, so it is not 'the same body as a plain block': it needs restructuring, or dropping the unused `errors` branch, which removes a stock shadcn API. Both files are shadcn's generated code and AGENTS.md step 5 says to change them only where Base UI's docs justify it and to offer the rest as a suggestion, which the finding notes. Low value; confidence low to medium.

<sub>Reported by: lib-misc-5</sub>

## Consistency

### C1. new-code-button.tsx calls a hook and passes onClick but has no "use client", unlike every other component that does

**Where:** `src/components/auth/new-code-button.tsx:1-4`; `src/components/auth/new-code-button.tsx:30`; `src/components/auth/new-code-button.tsx:37`; `src/hooks/use-countdown.ts:1`

**What's wrong:** By the AGENTS.md step 3 rule a file needs the directive when it calls a React hook or passes a function to a part. `NewCodeButton` calls `useCountdown` (state and a layout effect) and passes `onClick`, yet it is the only such component in src/components without the directive (checked every .tsx outside ui/). It works only because its three importers (sign-in-form, code-confirm-form, change-email-dialog) are client files; imported from a server component, the build fails with an error that points at use-countdown.ts, not at this file. Its sibling code-input.tsx, with no hook and no handler, rightly has none.

**Simpler version:**

```
+ "use client";
+
  import { useTranslations } from "next-intl";
```

**Net lines removed:** about -2 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/next/dist/docs/app/api-reference/directives/use-client.md`

**Verifier:** src/components/auth/new-code-button.tsx has no directive (line 1 is the next-intl import), calls `useCountdown` at line 30 (which uses `useState` and `useLayoutEffect`, src/hooks/use-countdown.ts:1-16) and passes `onClick` at line 37. By AGENTS.md step 3 that needs "use client". I scanned every .tsx under src/components outside ui/ that lacks the directive: the others (profile-settings, sessions-settings, sign-in-methods-settings, delete-account-settings, consent) call only `useTranslations`, `useLocale` or `useId`, which run on the server, so this is the only file that breaks the rule. Its three importers (sign-in-form.tsx, code-confirm-form.tsx, change-email-dialog.tsx) all start with "use client", which is why it builds today. Adding the directive changes nothing at runtime: the file is already in the client module graph, and its only other export, `NEW_CODE_INTENT`, is a string constant imported by client files.

**Corrections from verification:** The claim about which file the build error would name if a server component imported it was not tested (no build allowed); treat that detail as likely, not proven. Net -2 lines is right.

<sub>Reported by: cross-4</sub>

---

### C2. Change-email dialog restarts with a key counter; every other dialog restarts by unmounting its content

> Two verifiers disagreed on the saving: one counted about 8 lines, the other about zero. Treat it as a consistency change, not a shortening.

**Where:** `src/components/settings/email-field.tsx:26-28`; `src/components/settings/email-field.tsx:37-52`; `src/components/settings/change-email-dialog.tsx:53-61`; `src/components/settings/change-email-dialog.tsx:141-145`; `src/components/settings/glyph-picker-dialog.tsx:48`; `src/components/settings/photo-crop-dialog.tsx:49`; `src/components/settings/delete-account-dialog.tsx:17-37`

**What's wrong:** GlyphPicker, PhotoCropper and CodeConfirmForm keep their state in a component rendered inside ResponsiveDialog, so closing unmounts it and the next opening starts over. ChangeEmailDialog keeps its useActionState outside the dialog, so EmailField needs an `attempt` counter, a `key`, a separate Button with a two-step onClick, and an `onClose` prop to make up for it.

**Simpler version:**

```
Make change-email-dialog.tsx export the form only (ChangeEmailForm: current, google, onDone), and let EmailField own the dialog like sign-out-other-sessions-button.tsx does:

const [open, setOpen] = useState(false);
<ResponsiveDialog title={t("changeEmailTitle")} open={open} onOpenChange={setOpen}
  trigger={<Button variant="outline" aria-label={t("changeEmailLabel")}>{t("changeEmail")}</Button>}>
  <ChangeEmailForm current={email} google={google} onDone={...} />
</ResponsiveDialog>

Drops `attempt`, `key`, the `open`/`onClose` props and their doc lines, and the onClick block.
```

**Net lines removed:** about 4 (reviewer's first estimate 10) · **Size:** S

**Changes behaviour:** No. The form resets when the popup unmounts after closing instead of on the next open; the person sees the same thing. The button gains the trigger's aria-expanded, as the other dialog buttons have.

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://base-ui.com/react/components/dialog.md; https://react.dev/learn/preserving-and-resetting-state.md; https://base-ui.com/react/components/dialog.md (Portal unmounts its content when closed unless keepMounted)

**Verifier:** email-field.tsx:26-28, 37-58 and change-email-dialog.tsx:53-61, 141-145 are as described: useActionState lives outside ResponsiveDialog, so EmailField carries `attempt`, `key`, a separate Button with a two-step onClick, and `open`/`onClose` props. GlyphPicker (glyph-picker-dialog.tsx:48), PhotoCropper (photo-crop-dialog.tsx:49) and CodeConfirmForm inside DeleteAccountDialog/DisconnectGoogleDialog all rely on the popup unmounting on close; no `keepMounted` anywhere in src, so the same holds for a ChangeEmailForm child. ResponsiveDialog accepts trigger plus controlled open together (sign-out-other-sessions-button.tsx:25-32 does it), and DialogTrigger render={<Button aria-label=...>} keeps the DOM and label. Result is shorter and matches the other dialogs.

**Corrections from verification:** Net is about 8 lines, not 10 (the ResponsiveDialog wrapper and its import move to email-field.tsx). One tiny edge differs: today a reopen during the ~150 ms exit animation gets a fresh form (new key); after the change it resumes the old step, as the delete/disconnect dialogs already do. The doc comment sentence 'Give it a new key each time it opens' (change-email-dialog.tsx:65) goes too.

**Corrections on the same finding from another reviewer (`lib-misc-7`):** Net about 6 holds. Behaviour corner as stated (reopening during the closing animation shows the old step). The doc comment at change-email-dialog.tsx:63-68 ('Give it a new key each time it opens') and the file name (it would export a form, not a dialog; AGENTS.md wants full, matching names) need updating with it.

**Corrections on the same finding from another reviewer (`lib-base-ui-6`):** The net saving is about zero, not 2: the inner ChangeEmailForm needs its own function and props (current, google, onDone), which costs roughly what the attempt counter, key and hand-written onClick save. EmailField must keep controlled `open` because onDone closes the dialog (email-field.tsx:53-56), so the sketch's open + onOpenChange + trigger shape is right. Value is consistency only; the doc comment at change-email-dialog.tsx:65 must be updated with it.

<sub>Reported by: settings-ui-4, lib-misc-7, lib-base-ui-6</sub>

---

### C3. Two ways to give CLI tools .env.local, one through an undeclared dependency

> A sibling finding that removed `loadEnvConfig` without adding `--env-file` was refuted: Bun does not hand `.env.local` to a script's child process. The cheapest fix is `bun add @next/env`.

**Where:** `drizzle.config.ts:1`; `drizzle.config.ts:4`; `package.json:17`; `package.json:19`; `package.json:20`; `package.json:21`; `package.json:22`

**What's wrong:** consent:migrate, test and ngrok get .env.local from bun --env-file=.env.local. drizzle-kit gets it from loadEnvConfig in drizzle.config.ts, imported from @next/env, which package.json does not list (it resolves only because next depends on it; Next's docs say to install it).

**Simpler version:**

```
One way, the one the other scripts use:

"db:migrate": "bun --env-file=.env.local drizzle-kit migrate",
"db:studio": "bun --env-file=.env.local drizzle-kit studio",

and drop lines 1 and 4-5 of drizzle.config.ts (the import, the comment, the loadEnvConfig call). db:generate needs no database: it ran here from a config with no dbCredentials. Checked in a scratch project on Bun 1.4.3: plain `bun run <script>` does not pass .env.local to a node child, `bun --env-file=.env.local run <script>` does. If the config-side load is preferred instead, add @next/env to package.json.
```

**Net lines removed:** about 4 · **Size:** S

**Changes behaviour:** Developer-only: running drizzle-kit directly, outside the bun scripts, no longer finds DATABASE_URL_UNPOOLED by itself.

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/next/dist/docs/app/guides/environment-variables.md`; https://bun.com/docs/runtime/env

**Verifier:** package.json:17-22 and drizzle.config.ts:1-5 are as described; @next/env is not in package.json, and Next's own doc says to install it (node_modules/next/dist/docs/app/guides/environment-variables.md:89-111, `bun add @next/env`). I re-checked the Bun claim in a scratch project on Bun 1.4.3: `bun run <script>` with a node child printed undefined for a .env.local variable, `bun --env-file=.env.local run <script>` printed it. node_modules/.bin/drizzle-kit has a node shebang, so the --env-file flag is needed.

**Corrections from verification:** The doc path is node_modules/next/dist/docs/app/guides/environment-variables.md. Note the current way is the one Next documents; the real defect is only the undeclared dependency, so the cheaper fix is `bun add @next/env` (+1 line). The proposed way removes about 4 lines and makes drizzle-kit depend on being run through the bun scripts (stated). db:generate needs no --env-file; db:up's nested `bun db:migrate` keeps working because the flag sits in the script itself.

<sub>Reported by: db-5</sub>

---

### C4. Glyph route types its context by hand; the layout already uses Next's generated route helpers

**Where:** `src/app/avatars/glyphs/[file]/route.ts:12-15`; `src/app/[locale]/layout.tsx:48`

**What's wrong:** The root layout uses the global `LayoutProps<"/[locale]">`, but the only Route Handler with params spells `{ params }: { params: Promise<{ file: string }> }` by hand. `RouteContext` is the same generated helper for Route Handlers (present in .next/types/routes.d.ts), and it fails the type check if the folder is renamed.

**Simpler version:**

```
-export async function GET(
-  _request: Request,
-  { params }: { params: Promise<{ file: string }> },
-) {
+export async function GET(_request: Request, { params }: RouteContext<"/avatars/glyphs/[file]">) {
```

**Net lines removed:** about 0 (reviewer's first estimate 2) · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/next/dist/docs/app/api-reference/file-conventions/route.md (lines 115-130, RouteContext helper)`; `node_modules/next/dist/docs/app/api-reference/config/next-config-js/typedRoutes.md`

**Verifier:** route.ts:12-15 hand-types the context; layout.tsx:48 uses LayoutProps<"/[locale]">. typedRoutes is true (next.config.ts:56), .next/types/routes.d.ts declares RouteContext and lists "/avatars/glyphs/[file]": { file: string }, and node_modules/next/dist/docs/app/api-reference/file-conventions/route.md documents the helper. Types only, no behaviour change.

**Corrections from verification:** Net lines removed is 0, not 2: the one-line signature in the sketch is over 80 columns, so Biome keeps it on four lines with only the type of the second parameter changing to RouteContext<"/avatars/glyphs/[file]">. It is a consistency/type-safety change, not a shortening.

<sub>Reported by: lib-next-3</sub>

---

### C5. "Where a signed-in visitor goes" is built by hand in the proxy and with `getPathname` in the other two places

**Where:** `src/proxy.ts:28`; `src/proxy.ts:37-48`; `src/app/api/signed-in/route.ts:14-16`; `src/components/auth/sign-in-form.tsx:85-90`

**What's wrong:** The route handler and the sign-in form both do `getPathname({ locale, href: next })`. The proxy concatenates `/${locale}${...}` and needs its own special case and comment for `/` (`next === "/" ? "" : next`), which `getPathname` already handles (`/` -> `/pl`, `/?settings=account` -> `/pl?settings=account`, verified in my scratch test).

**Simpler version:**

```
 function signedInPath(searchParams, origin) {
   const error = searchParams.get("error");
-  if (error) return `?${new URLSearchParams({ settings: "account", error })}`;
-  const next = nextPath(searchParams, origin);
-  return next === "/" ? "" : next;
+  if (error) return `/?${new URLSearchParams({ settings: "account", error })}`;
+  return nextPath(searchParams, origin);
 }
 ...
-new URL(`/${locale}${signedInPath(searchParams, origin)}`, ...)
+new URL(getPathname({ locale, href: signedInPath(searchParams, origin) }), ...)

and drop the "`/` gives `\"\"`, as `/en/` would redirect again" sentence. Unverified: that `@/i18n/navigation` (next-intl's `createNavigation`) bundles into the proxy; it does in the route handler.
```

**Net lines removed:** about 1 (reviewer's first estimate 3) · **Size:** S

**Changes behaviour:** No

**Confidence:** low (the verifier could not confirm it)

**Docs:** https://next-intl.dev/docs/routing/navigation#getpathname; `node_modules/next-intl/dist/types/navigation (createNavigation, v4.17.4)`

**Verifier:** The equivalence holds: the scratch test shows getPathname({locale:'pl', href:'/'}) = '/pl' and '/?settings=account' -> '/pl?settings=account', the same strings the proxy builds by hand, and route.ts:14-16 and sign-in-form.tsx:85-90 do use getPathname. But the finding itself leaves open whether @/i18n/navigation (createNavigation, whose default export condition pulls next/navigation, React hooks and next-intl's Link) bundles into proxy.ts, and I could not establish it without a build. The proxy's own comment (lines 22-23) shows the author already avoids App-only code there.

**Corrections from verification:** Net saving is about 1 line, not 3 (signedInPath loses one line and part of a comment, an import is added). With that little gain and an unverified bundling risk it is not worth taking unless a build confirms it. Confidence low is right.

<sub>Reported by: app-shell-3</sub>

## Dead code

### D1. Unused shadcn exports in src/components/ui, one unused file and one unused message key

> Stock shadcn parts, so by AGENTS.md step 5 this is a suggestion for you to accept. After deleting, more imports in `dropdown-menu.tsx` and `input-group.tsx` become unused (see corrections).

**Where:** `src/components/ui/avatar.tsx:54-97 (AvatarBadge, AvatarGroup, AvatarGroupCount)`; `src/components/ui/dropdown-menu.tsx:11-13 (DropdownMenuPortal)`; `src/components/ui/dropdown-menu.tsx:53-75 (DropdownMenuGroup, DropdownMenuLabel)`; `src/components/ui/dropdown-menu.tsx:126-249 (Sub, SubTrigger, SubContent, CheckboxItem, RadioGroup, RadioItem)`; `src/components/ui/dropdown-menu.tsx:272-286 (DropdownMenuShortcut)`; `src/components/ui/input-group.tsx:68-105 (InputGroupButton and its variants)`; `src/components/ui/input-group.tsx:135-149 (InputGroupTextarea)`; `src/components/ui/textarea.tsx:1-17 (only used by InputGroupTextarea)`; `src/components/ui/select.tsx:14-22 (SelectGroup)`; `src/components/ui/select.tsx:106-117 (SelectLabel)`; `src/components/ui/select.tsx:147-166 (SelectSeparator)`; `src/components/ui/table.tsx:39-50 (TableFooter)`; `src/components/ui/table.tsx:91-102 (TableCaption)`; `src/components/ui/toast.tsx:138-160 (ToastClose)`; `src/components/ui/toast.tsx:234-235 (createToastManager, useToastManager re-exports)`; `src/i18n/messages/en.json:246-248 (Toast.close)`; `src/i18n/messages/pl.json:246-248 (Toast.close)`; `src/components/ui/badge.tsx:55 (badgeVariants export)`; `src/components/ui/tabs.tsx:80 (tabsListVariants export)`

**What's wrong:** None of these is imported anywhere outside its own file (checked every name against all of src). Biome's linter is off in this folder, so nothing flags them. `textarea.tsx` is reachable only through the unused InputGroupTextarea, and the `Toast.close` message exists only for the unused ToastClose. The export-only names (DialogOverlay, DialogPortal, DrawerPortal, DrawerOverlay, DrawerSwipeHandle, ToastPortal, ToastProvider, ToastViewport, Toast, ToastAction, ToastContent, ToastTitle, ToastDescription, SelectScrollUp/DownButton) are used inside their files and only need dropping from the export lists.

**Simpler version:**

```
Delete the listed functions, textarea.tsx and the two `Toast.close` keys; trim the export lists to what is imported. `shadcn add <component>` brings any of them back when a feature needs it.
```

**Net lines removed:** about 390 · **Size:** M

**Changes behaviour:** No.

**Confidence:** high (confirmed by the verifier)

**Docs:** https://base-ui.com/react/components/toast.md

**Verifier:** Grepped every listed name with word match across src, docs and .scratch: each one appears only in its own file in src/components/ui (Textarea only in textarea.tsx and input-group.tsx; `Toast` namespace only in en.json/pl.json line 246 and toast.tsx:144). No dynamic use: no template-literal keys for "Toast", no config-driven imports of these parts. InputGroupAddon/Input/Text stay used by handle-field.tsx. Summed line ranges come to roughly 390-400.

**Corrections from verification:** Line fixes: SelectSeparator starts at select.tsx:148; TableCaption 91-102 and TableFooter 39-50 are right. inputGroupButtonVariants (input-group.tsx:68-84) goes with InputGroupButton. These are stock shadcn parts, so by AGENTS.md shadcn step 5 the deletion is a suggestion for the user to accept, not a defect; SelectSeparator in particular carries the project's inset/flush pair that AGENTS.md asks for when installing, so it would have to be redone after a later `shadcn add`.

**Corrections on the same finding from another reviewer (`dead-code-1`):** Follow-on removals the finding misses, all made dead by the deletion: (a) src/components/ui/dropdown-menu.tsx:1 `import * as React` and :4-5 (ArrowRight01Icon, Tick02Icon, Icon) become unused, since their only uses are at lines 149, 161, 203, 243, 275 inside the deleted parts; (b) src/components/ui/input-group.tsx:7 `import { Button }` becomes unused ("use client" stays: InputGroupAddon passes an onClick); (c) src/components/ui/toast.tsx:6 `useTranslations` import and the `Toast.close` message (src/i18n/messages/en.json:246-248 and the same block in pl.json) are used only by ToastClose, so they go too (Button and Cancel01Icon stay, used by ToastAction and the badges). My count of the listed ranges plus export-list entries is about 400 lines (avatar 47, dropdown-menu ~183, input-group ~59, textarea 17, select 46, table 28, toast ~25 plus 6 message lines), so 380 is slightly low. Size M and confidence high hold.

**Corrections on the same finding from another reviewer (`lib-base-ui-5`):** Overlaps ui-lib-4 (ToastClose, the two aliases, the Toast.close keys); merge. Cancel01Icon and Button stay imported (error badge, ToastAction).

<sub>Reported by: ui-lib-4, dead-code-1, lib-base-ui-5</sub>

---

### D2. Template leftovers: example `posts` table and the demo buttons

> Depends on whether this repo is the template or the product (see Worth reconsidering). Dropping `posts` needs a new migration, which adds a snapshot file.

**Where:** `src/server/db/schema.ts:5-29`; `src/server/db/index.ts:5`; `src/server/db/index.ts:15`; `src/components/demo/demo-modal.tsx:1-18`; `src/components/demo/demo-toast.tsx:1-33`; `src/app/[locale]/page.tsx:4-5`; `src/app/[locale]/page.tsx:13-16`; `src/i18n/messages/en.json:235`; `src/i18n/messages/en.json:249`; `src/i18n/messages/pl.json:235`; `src/i18n/messages/pl.json:249`; `docs/research/account-deletion.md:24`; `docs/research/account-deletion.md:110`

**What's wrong:** `posts` is commented "Example table, replace with your own" and no query, action or component reads or writes it; only its own `relations` and the first migration mention it. DemoModal and DemoToast are commented "Placeholder ... Delete when no longer needed" and are the only users of the `DemoModal` and `DemoToast` message namespaces. The repo is now a named product (GLOSSARY.md: Cathoclesia) but still carries these scaffolds.

**Simpler version:**

```
schema.ts: drop `posts` and its relation (leave the file with an empty `defineRelations` or drop `relations` from db/index.ts until the first real table), then `bun db:generate` for a DROP TABLE migration. Delete src/components/demo/, the two imports and the button row in page.tsx, and the `DemoModal`/`DemoToast` blocks in en.json and pl.json. Remove the two `posts` mentions in docs/research/account-deletion.md.
```

**Net lines removed:** about 110 · **Size:** S

**Changes behaviour:** Yes, small: the home page loses its "open dialog" and "show toast" demo buttons, and a new migration drops the empty `posts` table. Nothing else reads either. Note the demo toast is currently the only place a TooltipTrigger/TooltipContent is rendered; ui/tooltip.tsx stays in use through TooltipProvider in the layout.

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://orm.drizzle.team/docs/relations-v2

**Verifier:** src/server/db/schema.ts:5-29 is the `posts` table commented "Example table, replace with your own" plus its relation; a repo-wide word-grep for `posts` finds only schema.ts, the first migration (drizzle/20261215145228_illegal_lord_hawal/migration.sql:28,36,38) and docs/research/account-deletion.md:24 and :110. No test, action or query uses it. src/server/db/index.ts:5,15 are the only import of `relations`. DemoModal (18 lines) and DemoToast (33 lines) both carry "Placeholder ... Delete when no longer needed" comments and are imported only at src/app/[locale]/page.tsx:4-5, rendered at :15-16 inside the wrapper div at :14-17; the DemoModal/DemoToast namespaces (en.json and pl.json :235 and :249) have no other reader. Tooltip/TooltipTrigger/TooltipContent are indeed used only in demo-toast.tsx, with TooltipProvider in src/app/[locale]/layout.tsx:18,61,83. The behaviour change (demo buttons gone, a DROP TABLE migration) is stated.

**Corrections from verification:** Count: schema.ts 25 + demo files 51 + page.tsx 6 (2 imports, 4-line div) + 11 message lines in each of en.json and pl.json = about 104 source lines, so 110 is close; but `bun db:generate` adds a new migration folder (migration.sql plus a full snapshot.json), so the repo-wide net is smaller than stated. After the removal Tooltip, TooltipTrigger and TooltipContent in src/components/ui/tooltip.tsx have no caller left (only TooltipProvider), which makes them dead code of the dead-code-1 kind, or the provider removable too; the finding should say which. The whole home page (src/app/[locale]/page.tsx:18-81, HomePage messages, public/next.svg, public/vercel.svg) is still the create-next-app template, so removing only the button row leaves the scaffold page in place. Dropping the table is a schema change on shared databases, so the user has to run the migration themselves; medium confidence is right.

**Corrections on the same finding from another reviewer (`db-4`):** Two caveats. README.md:1-3 still calls the repo 'Next.js template… My starting point for new Next.js projects' and schema.ts:5 says 'Example table, replace with your own': the table is a deliberate placeholder, so this is closer to 'Worth reconsidering' than plain dead code. And the net ignores the new DROP TABLE migration folder (migration.sql plus a snapshot) that bun db:generate adds; src loses about 32 lines. Duplicate of lib-drizzle-4.

<sub>Reported by: dead-code-3, db-4, lib-drizzle-4</sub>

---

### D3. Sidebar and chart colour tokens in globals.css are used by nothing

**Where:** `src/app/globals.css:11-23`; `src/app/globals.css:76-89`; `src/app/globals.css:117-129`

**What's wrong:** `--sidebar*` (8 per theme) and `--chart-1..5` (5 per theme), plus their 13 `--color-*` mappings in `@theme inline`, come from shadcn's init. No class or `var()` in src uses them (no `bg-sidebar`, `text-chart-*`, `var(--sidebar…)`, `var(--chart…)`); the `sidebar` tabs variant uses foreground/black tints instead. The comments on lines 50, 74 and 96-97 describe a sidebar surface that does not exist.

**Simpler version:**

```
Delete the 13 mappings in `@theme inline` and the 13 variables in each of `:root, .light` and `.dark` (and the comment on line 76); drop "sidebar <" from the two surface-order comments. `shadcn add sidebar` or `chart` would need them back, and the tuned values (3:1 contrast notes) would be lost unless kept in a note.
```

**Net lines removed:** about 40 · **Size:** S

**Changes behaviour:** No.

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://ui.shadcn.com/docs/theming; https://tailwindcss.com/docs/theme

**Verifier:** src/app/globals.css:11-23 holds the 13 `--color-sidebar*`/`--color-chart-*` mappings, 77-89 and 117-129 the 13 variables per theme. Grep for (bg|text|border|ring|fill|stroke|...)-(sidebar|chart) and var(--sidebar/--chart/--color-sidebar/--color-chart) across src finds nothing outside globals.css; the only other `sidebar` hits are the `variant="sidebar"` tabs (tabs.tsx, settings-dialog.tsx), which use black tints. node_modules/shadcn/dist/tailwind.css has no reference to either. 13+13+13+1 comment = 40 lines.

**Corrections from verification:** The surface-order comments that mention the sidebar are at lines 51 and 97, and the `--ring` comment at line 74 ("3:1 on the page and on the sidebar") also needs editing. The values were tuned by hand (comment at line 76, sidebar placed in the surface order), so they read as kept on purpose for a future sidebar/chart; medium confidence is right and it is the user's call.

**Corrections on the same finding from another reviewer (`dead-code-2`):** The chart comment is at globals.css:76, so the third location should read 76-89, not 77-89. Three more comments need trimming, not only the two surface-order ones: lines 50-51 ("sidebar < background < card < popover"), line 74 ("3:1 on the page and on the sidebar") and line 97. The values were tuned on purpose (git history: 163064c, bb92921), which the finding already names as the cost; medium confidence is right.

<sub>Reported by: ui-lib-6, dead-code-2</sub>

---

### D4. usernameClient is loaded in the auth client and never used

**Where:** `src/lib/auth-client.ts:4`; `src/lib/auth-client.ts:12`

**What's wrong:** No component calls authClient.isUsernameAvailable or signIn.username: handle checks and saves go through the checkHandle and updateProfile Server Actions, and /sign-in/username is disabled. The plugin only adds client code to the sign-in pages.

**Simpler version:**

```
- usernameClient,
- usernameClient({ displayUsername: false }), // As on the server

(The other direction, keeping it and replacing the checkHandle action with authClient.isUsernameAvailable, would move the error-code mapping into the browser and isn't shorter.)
```

**Net lines removed:** about 2 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Docs:** https://www.better-auth.com/docs/plugins/username.md

**Verifier:** grep: authClient is used only for linkSocial, emailOtp.sendVerificationOtp, signIn.emailOtp and signIn.social. usernameClient (plugins/username/client.mjs) adds only type inference, $ERROR_CODES and one atom listener for /sign-in/username, which the server disables (index.ts:45). Nothing reads authClient.$ERROR_CODES or the username client types.

**Corrections from verification:** Net 2-3 lines (the import line too). Duplicate of lib-better-auth-5: merge.

<sub>Reported by: auth-account-5, lib-better-auth-5</sub>

---

### D5. Unused `redirect` export from the navigation module

**Where:** `src/i18n/navigation.ts:5`

**What's wrong:** createNavigation's `redirect` is destructured and exported but nothing imports it (the proxy and /api/signed-in build their own responses; the sign-in form uses window.location).

**Simpler version:**

```
- export const { Link, redirect, usePathname, useRouter, getPathname } =
+ export const { Link, usePathname, useRouter, getPathname } =
```

**Net lines removed:** about 0 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Docs:** https://next-intl.dev/docs/routing/navigation

**Verifier:** navigation.ts:5 exports redirect; grep of every import from @/i18n/navigation in src shows only Link, useRouter, usePathname and getPathname being imported (10 importers). No dynamic use is possible for a named export. Net 0 lines.

**Corrections from verification:** Duplicate of app-shell-5. Note app-shell-6's alternative would start using this export; drop it only if that is not taken.

<sub>Reported by: lib-next-intl-3, app-shell-5</sub>

## Server/client and data

Every other `"use client"` in `src/components` was checked against the AGENTS.md rule and is justified. The missing directive in `new-code-button.tsx` is C1.

### X1. field.tsx is a client file only because of a useMemo around a prop nobody passes

> Two sizes: drop only `useMemo` and the directive (about 5 lines, no approval needed), or also drop the unused `errors` prop (about 36 lines, a suggestion under AGENTS.md step 5).

**Where:** `src/components/ui/field.tsx:1`; `src/components/ui/field.tsx:3`; `src/components/ui/field.tsx:210-259`; `src/components/settings/profile-settings.tsx`; `src/components/settings/sign-in-methods-settings.tsx`; `src/components/settings/sessions-settings.tsx`; `src/components/settings/delete-account-settings.tsx`

**What's wrong:** `FieldError` takes `errors` (an array to dedupe into a list) and wraps the work in `useMemo`; that hook is the file's only reason for `"use client"` (AGENTS.md step 3). All 16 call sites pass children only, `errors` is never used, and React Compiler is on, so the memo adds nothing. Four server components import FieldSet/Field from this file, so every Field part they render is shipped and hydrated as client code for no reason.

**Simpler version:**

```
-"use client";
-import { useMemo } from "react";
 ...
 function FieldError({ className, children, ...props }: React.ComponentProps<"div">) {
   if (!children) return null;
   return (
     <div role="alert" data-slot="field-error" className={cn("text-sm font-normal text-destructive", className)} {...props}>
       {children}
     </div>
   );
 }
(If the `errors` prop should stay as shadcn ships it, keep the body and only drop `useMemo` and the directive: plain code, same output.)
```

**Net lines removed:** about 36 · **Size:** S

**Changes behaviour:** No. Same markup; Field parts used from server components stop being client components.

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/next/dist/docs/app/api-reference/directives/use-client.md`; `node_modules/next/dist/docs/app/api-reference/config/next-config-js/reactCompiler.md`

**Verifier:** src/components/ui/field.tsx:1 has "use client", line 3 imports useMemo, and the only hook call in the file is useMemo at line 218 (grep for use*( finds nothing else). No call site passes `errors` (grep `errors=` in src: none). profile-settings, sign-in-methods-settings, sessions-settings and delete-account-settings have no "use client" and are imported only by the server component account-settings.tsx, so they are server components importing Field parts. reactCompiler: true is at next.config:55. `if (!children) return null` gives the same output as today when `errors` is unset.

**Corrections from verification:** There are 11 <FieldError> call sites outside field.tsx, not 16. FieldError is lines 210-259 (50 lines); net about 36 removed holds. Dropping the `errors` prop departs from shadcn's stock file (AGENTS.md shadcn step 5: offer as a suggestion); the finding's fallback (keep the body, drop only useMemo and the directive, net about 5 lines) needs no such approval and gets the same server/client gain. Duplicate of lib-base-ui-3.

**Corrections on the same finding from another reviewer (`lib-base-ui-3`):** 11 <FieldError> call sites, not 12. Net about 36 lines (FieldError is 210-259), not 30. Duplicate of ui-lib-3; merge. Keeping the stock body and dropping only useMemo and the directive is the variant that needs no step-5 approval.

<sub>Reported by: ui-lib-3, lib-base-ui-3</sub>

---

### X2. demo-modal.tsx does not need "use client"

**Where:** `src/components/demo/demo-modal.tsx:1`

**What's wrong:** DemoModal calls only useTranslations (runs on the server in next-intl) and passes strings and a `<Button>` element to ResponsiveDialog, which is itself a client component. No hook, handler or render function, so by the AGENTS.md step 3 rule the directive is unneeded. Every other "use client" in src/components/settings, responsive-dialog.tsx and demo-toast.tsx is justified (a React hook, or a function passed down such as onDone/onClick).

**Simpler version:**

```
- "use client";
-
  import { useTranslations } from "next-intl";
```

**Net lines removed:** about 2 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/next/dist/docs/app/api-reference/directives/use-client.md`; https://next-intl.dev/docs/environments/server-client-components

**Verifier:** demo-modal.tsx calls only useTranslations and passes two strings and a <Button> element to ResponsiveDialog (itself "use client"). No hook, handler or function crosses the boundary, so the AGENTS.md step 3 rule says the directive is unneeded; page.tsx (a Server Component) already uses useTranslations the same way. The one risk, a Server-Component-created element reaching Base UI's `render` prop as a Flight lazy wrapper, is handled by the installed Base UI 1.9.0: node_modules/@base-ui/react/internals/useRenderElement.js:108-123 (unwrapLazyRenderProp) unwraps exactly that case before cloneElement. Button (src/components/ui/button.tsx) has no "use client" and renders fine on the server.

**Corrections from verification:** Not built or run (build not allowed), and no other Server Component in the repo currently passes an element into a Base UI `render` across the client boundary, so open the home page once after the change. Confidence medium-high rather than high.

**Corrections on the same finding from another reviewer (`lib-next-intl-4`):** Not built (build is off limits), so medium confidence stands. AGENTS.md states the rule for src/components/ui/, so this is the same principle applied to a feature component rather than a literal rule breach.

<sub>Reported by: settings-ui-7, lib-next-intl-4</sub>

## Docs drift

Most research files say they are research, not decision records, so for those the fix is a one-line note on what was built, not a rewrite.

### O1. README still describes the blank template: Google sign-in, settings, avatars and tests are missing from "What's included"

**Where:** `README.md:1`; `README.md:7`; `README.md:11`; `README.md:19`; `src/server/auth/index.ts:184`; `src/server/auth/avatar-photos.ts:1`; `src/app/avatars/glyphs/[file]/route.ts:1`; `src/components/settings/settings-dialog.tsx:1`; `GLOSSARY.md:1`

**What's wrong:** README is titled "Next.js template" and its "What's included" list stops at sign-in codes by email. The code now also has Google as a sign-in method, a settings dialog (name, handle, avatar as photo in Vercel Blob or DiceBear glyph, changing the email address, sessions list, sign-in methods, account deletion with a code), and a test suite. GLOSSARY.md and ADR 0004 (`cathoclesia-photos-dev`) already treat the repo as Cathoclesia.

**Simpler version:**

```
Add to the list:
- **Google sign-in** (optional, on when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set), connected and disconnected in settings
- **Account settings**: name, handle, avatar (a photo in [Vercel Blob](https://vercel.com/docs/vercel-blob), re-encoded with sharp, or a DiceBear glyph), changing the email address with a code from each address, sessions, deleting the account with a code
- **Tests** with `bun run test`, against the local Postgres and Redis
And either retitle the README for Cathoclesia or say in one line that Cathoclesia is being built on the template.
```

**Net lines removed:** about -4 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Verifier:** README.md:1-19 is titled "Next.js template" and its list stops at sign-in codes; it names neither Google sign-in (src/server/auth/index.ts:184), the settings dialog (src/components/settings/, 24 files), avatars (avatar-photos.ts, avatars/glyphs route), Vercel Blob, nor the tests (src/test, bunfig.toml). GLOSSARY.md:1 is "# Cathoclesia" and ADR 0004 names `cathoclesia-photos-dev`. All cited files exist.

**Corrections from verification:** package.json `name` and compose.yaml `name` are still `nextjs-template`, and README step 1 still says `gh repo create --template`, so retitling is a decision for the user, not a pure fix. Net lines about -4 as stated.

**Corrections on the same finding from another reviewer (`app-shell-7`):** Overlaps lib-next-4; merge them, and include lib-next-4's BLOB_STORE_ID point for the Vercel section. Docs only, adds about 6 lines.

**Corrections on the same finding from another reviewer (`lib-next-4`):** The `test` script is at package.json:21, not 22. Whether connecting the Blob store in the Vercel dashboard adds BLOB_STORE_ID by itself was not established, so point (3) stays medium. Overlaps app-shell-7; merge them.

<sub>Reported by: docs-1, app-shell-7, lib-next-4</sub>

---

### O2. README "Deploy to Vercel" misses BLOB_STORE_ID, which the build requires there, and .env.example never names it

**Where:** `README.md:110`; `.env.example:30`; `src/server/env.ts:32`; `src/server/env.ts:39`

**What's wrong:** README says to add the variables from `.env.example` plus `NEXT_TELEMETRY_DISABLED=1`, and that the build stops if one is missing. On Vercel the schema requires `BLOB_STORE_ID` (not in `.env.example`) and does not read `BLOB_READ_WRITE_TOKEN` or `NGROK_URL` (both in `.env.example`, local-only). Following the README as written ends in the build stopping on `BLOB_STORE_ID`.

**Simpler version:**

```
README.md:110: "Add the variables from `.env.example` except `BLOB_READ_WRITE_TOKEN` and `NGROK_URL`, plus `NEXT_TELEMETRY_DISABLED=1` and `BLOB_STORE_ID` (connect the production Blob store to the project; see docs/adr/0004-store-photos-in-vercel-blob-for-now.md), and keep Vercel's system environment variables turned on."
.env.example:30: "# Vercel Blob store for photos, local only (Storage > the dev store > .env.local tab). On Vercel set BLOB_STORE_ID instead"
```

**Net lines removed:** about 0 · **Size:** S

**Changes behaviour:** No

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/@vercel/blob/dist/index.d.ts:325`; `node_modules/@vercel/blob/dist/create-folder-DoYODb65.d.ts:18`

**Verifier:** src/server/env.ts:32 requires BLOB_STORE_ID in the Vercel branch of the discriminated union, validateEnv runs from next.config.ts:6 and exits on failure, and neither README.md:110 nor .env.example names BLOB_STORE_ID. BLOB_READ_WRITE_TOKEN (env.ts:39) and NGROK_URL (env.ts:37) are in the local branch only. @vercel/blob 2.9.0 types (dist/index.d.ts:325, create-folder-*.d.ts) confirm storeId/BLOB_STORE_ID with the OIDC token.

**Corrections from verification:** Setting BLOB_READ_WRITE_TOKEN or NGROK_URL on Vercel is harmless (zod strips unknown keys), so the only real gap is the missing BLOB_STORE_ID; NGROK_URL is already commented out in .env.example:25. Not verified whether connecting a Blob store to the project sets BLOB_STORE_ID automatically; if it does, the README needs only "connect the Blob store". Confidence medium is right.

<sub>Reported by: docs-2</sub>

---

### O3. docs/research/consent-and-analytics.md, README and an env comment describe a consent setup the code no longer has

**Where:** `docs/research/consent-and-analytics.md:16-17`; `docs/research/consent-and-analytics.md:75`; `docs/research/consent-and-analytics.md:78`; `docs/research/consent-and-analytics.md:88`; `docs/research/consent-and-analytics.md:95`; `docs/research/consent-and-analytics.md:128`; `README.md:13`; `src/server/env.ts:7`; `docs/adr/0001-self-host-c15t-consent.md:3`

**What's wrong:** The research file is the only written account of the consent design, and four of its statements are the opposite of the code: (1) lines 16 and 88 say the browser-loaded layout from the official example "is the better fit here" with language passed as `state={{ initialOverrides: { language } }}`, while the code streams from the server through a custom in-process `fetch` and `resolveConsent({ language })` (src/server/consent/index.ts:13-18); (2) line 128 says withdrawing reloads the page, while c15t.config.ts:20 sets `reloadOnConsentRevoked: false` and uses Google's `ga-disable-*` flag instead; (3) line 75 says visitors elsewhere get `worldOptOutNoPrompt()` and can turn analytics off, while the installed `recommendedPolicyRules()` gives them `world_none` (see the bug above); (4) line 78 says settings show "Necessary" and "Analytics", while the code adds Functionality through `consentCategories`. Also: README.md:13 says Google Analytics loads "only after a visitor accepts", which holds only under the opt-in rules (US privacy states and the world default load it with no choice); src/server/env.ts:7 says `DATABASE_URL_UNPOOLED` is "used by drizzle-kit migrations" but the consent backend uses it for every save at runtime (src/server/consent/config.ts:9). ADR 0001 matches the code but records none of these later decisions.

**Simpler version:**

```
Smallest fix, no rewrite of the research: add a short "What we built" paragraph at the top of docs/research/consent-and-analytics.md (or a second ADR next to 0001) with the three decisions that differ: banner streamed from the server via the in-process backend; no reload on withdrawal because gtag stops itself; world default rule. Then: README.md:13 -> "...which loads Google Analytics only once the visitor's region allows it: after they accept in Europe, Switzerland and Québec"; src/server/env.ts:7 -> `/** Direct Neon connection, used by drizzle-kit migrations and the consent backend */`.
```

**Net lines removed:** about -5 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Docs:** `node_modules/c15t/docs/frameworks/next/app-router.md (streamed layout)`; `node_modules/c15t/docs/integrations/google-tag.md (behaviour with reloadOnConsentRevoked: false)`; https://c15t.com/docs/frameworks/next/app-router

**Verifier:** Every cited line checked against the code. Research :16 and :88 recommend the browser-loaded layout with state={{ initialOverrides: { language } }}; src/server/consent/index.ts:13-18 streams resolveConsent({ language, fetch }) through the in-process backend. :128 says withdrawing reloads; c15t.config.ts:20 sets reloadOnConsentRevoked: false. :75 names worldOptOutNoPrompt(); config.ts:17 resolves to world_none. :78 says Necessary and Analytics; consent.tsx:40 adds functionality. README.md:13 says Google Analytics loads only after a visitor accepts, which is false under us_privacy_states_opt_out and world_none (prompt none, measurement on). src/server/env.ts:7 says DATABASE_URL_UNPOOLED is for drizzle-kit migrations, while src/server/consent/config.ts:9 uses it for the consent backend at runtime. ADR 0001 matches the code.

**Corrections from verification:** Weaker than "drift" for the research file: its line 3 says it is research, "not a decision record", so what is missing is a record of the later decisions (a "What we built" note or a second ADR), which is what the fix proposes. README.md:13 and src/server/env.ts:7 are plain drift. If consent-1 is fixed, research :75 becomes true again and drops off the list. The proposed README wording should also cover visitors whose location is unknown, who get the Europe rule. Duplicate of lib-c15t-6.

**Corrections on the same finding from another reviewer (`docs-12`):** consent.tsx line is 31 (comment) and 36 (the prop), not 30. The doc declares itself research, not a decision record; line 128 is a test observation that was true with c15t's default at the time. The streaming choice is recorded only in code comments, so the one-line outcome note or an ADR line is the fix. Confidence medium.

<sub>Reported by: consent-4, lib-c15t-6, docs-12</sub>

---

### O4. GLOSSARY.md has no entry for Handle (or for the emailed Code), the two words most of the account code is named after

**Where:** `GLOSSARY.md:7-41`; `src/lib/handle-rules.ts:1-6`; `src/server/auth/handle-check.ts:99-100`; `src/components/settings/handle-field.tsx:51-56`; `src/server/auth/username.ts:206-232`; `src/server/auth/actions.ts:28-37`; `src/lib/email-code.ts:11-16`; `src/i18n/messages/en.json:116-117`

**What's wrong:** The glossary exists so code, issues and conversations use one word, but 'handle' is missing: it names two lib/server files, a component, an action (`checkHandle`), a type (`HandleRefusal`) and a dozen messages, while Better Auth's field for it is `username`, which also names `username.ts`, `generateUsername` and `isTaken(username)`. The only place 'username' appears in the glossary is under Email address as a word to avoid, with no pointer to the handle. The same goes for 'code' (`CodeInput`, `CodeError`, `emailUserCode`, `EmailCode` messages) against Better Auth's 'OTP'. A reader of the glossary cannot tell which of the pair is ours.

**Simpler version:**

```
Add two entries under Accounts:

**Handle**:
The unique lowercase name people find an account by, shown after an @. Every account has one from sign-up, generated until the person changes it. Better Auth stores it as `username`.
_Avoid_: Username (except for Better Auth's field), nickname, display name

**Code**:
The six digits emailed to prove someone reads an inbox: to sign in, delete the account, disconnect Google, or change the email address. Works once, for 5 minutes and 3 tries.
_Avoid_: OTP (except for Better Auth's API), PIN, password

Optional follow-up, not needed for the glossary: `generateUsername` -> `generateHandle` in src/server/auth/username.ts, whose own doc comment already says 'A random handle'.
```

**Net lines removed:** about -8 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Verifier:** GLOSSARY.md (41 lines) has no Handle and no Code entry; `username` appears once, at line 25, as a word to avoid under Email address. The code uses 'handle' as its own word throughout (src/lib/handle-rules.ts:1-6, `isAllowedHandle` in src/server/auth/handle-check.ts:99-100, HandleField at src/components/settings/handle-field.tsx:51-56, `HandleRefusal` and `checkHandle` in actions.ts, en.json:116-117 and about a dozen more messages) while Better Auth's field is `username` (`generateUsername`, `isTaken(username)` in src/server/auth/username.ts, whose doc comment says 'A random handle'). The same holds for 'code' against Better Auth's OTP (`CodeError`, `emailUserCode`, `EmailCode` messages). The proposed entries match the code: handles are lowercase and unique, generated at sign-up (index.ts:207-216); codes last 5 minutes (index.ts:219) and allow 3 tries (routes.mjs:733), and are used for sign-in, deleting, disconnecting Google and changing the email address.

**Corrections from verification:** `generateUsername` is at src/server/auth/username.ts:219-226 (the file ends near 227), not 206-232. In the Code entry, 'Works once' is right for the confirming step; note that changing the email address uses two codes, one per address. Net -8 lines is right.

<sub>Reported by: cross-3</sub>

---

### O5. Three research files still describe the state before the feature was built, and one dialog text contradicts ADR 0005

**Where:** `docs/research/email-change.md:14`; `docs/research/email-change.md:154-165`; `docs/research/email-normalization.md:16`; `docs/research/email-normalization.md:118`; `docs/research/google-sign-in.md:26-30`; `docs/research/account-deletion.md:12`; `src/i18n/messages/en.json:179`

**What's wrong:** account-deletion.md opens with a 'What was built' paragraph; email-change.md, email-normalization.md and google-sign-in.md do not. They still say things that are no longer true ('change-email codes would be silently dropped today', 'So today J.Doe@gmail.com and jdoe@gmail.com are two accounts'), end in 'Open decisions' that ADRs 0005 and 0006 have settled, and google-sign-in.md recommends two things the code does differently (validating `locale` in the create hook, where the code does it in `mapProfileToUser`; stripping Google's stored tokens, which the code does not do). Line references into src/ have moved too (e.g. `index.ts:172` for the rate limit, now 222). Separately, the disconnect dialog says 'You can connect Google again at any time', while ADR 0005 records that someone who moved off their Gmail address cannot connect that Google account again.

**Simpler version:**

```
Add one 'What was built' paragraph to each of the three files, as account-deletion.md has, pointing at the ADR and naming the differences:

**What was built:** the emailOTP code flow with `verifyCurrentEmail`, called from Server Actions, HTTP paths closed; Google stays connected (docs/adr/0005-...). The 'Open decisions' below are settled there.

For the dialog, drop the second sentence of `disconnectDescription` (en and pl) or word it as 'if its email matches yours'.
```

**Net lines removed:** about -3 · **Size:** S

**Changes behaviour:** Docs only, plus one sentence of dialog text if the string is changed.

**Confidence:** medium (confirmed by the verifier)

**Docs:** `docs/adr/0005-sign-in-methods-proven-when-added.md`; `docs/adr/0006-gmail-addresses-compared-canonically.md`

**Verifier:** Only account-deletion.md has a 'What was built' paragraph (grep). email-change.md:14 still says change-email codes 'would be silently dropped today' and ends in Open decisions (154-165) that ADR 0005 settles; email-normalization.md:16 says 'So today J.Doe@gmail.com and jdoe@gmail.com are two accounts', which validateUserInfo/mailboxTaken now refuse; google-sign-in.md:28 recommends validating locale in the create hook (code: mapProfileToUser, index.ts:196-199) and :30 stripping stored tokens (no such hook in index.ts). en.json:179 says 'You can connect Google again at any time' while ADR 0005 line 13 records the case where that is false.

**Corrections from verification:** The stale rate-limit reference `src/server/auth/index.ts:172` is at email-change.md:130 (the limit is now index.ts:222); line 14 cites index.ts:176. The research files call themselves 'research, not a decision record', so this is a missing pointer to what was built rather than a wrong document; medium confidence is right. The dialog-text point is a separate, user-visible item and changing it changes copy in en and pl.

**Corrections on the same finding from another reviewer (`docs-10`):** Both docs are dated and say "This is research, not a decision record". The two code comments point at sections that are still accurate (email-normalization section 2 on Gmail's rules, google-sign-in section 3), not at the stale parts. ADRs 0005 and 0006 already link to these docs, so the outcome is recorded one way. Low priority; -2 lines.

**Corrections on the same finding from another reviewer (`docs-9`):** The doc is dated and states it is research, not a decision record, and section 1 is headed "What the repo has today", so stale "today" facts are expected. Value is only the one-line pointer to ADRs 0002-0004. Confidence medium.

**Corrections on the same finding from another reviewer (`auth-account-7`):** The session-location.ts:16 comment is accurate as worded (it speaks of the docs); see auth-account-6. The file calls itself research, not a decision record, so this is a missing pointer, low severity.

<sub>Reported by: auth-core-8, docs-10, docs-9, auth-account-7</sub>

---

### O6. google-sign-in research recommends stripping Google's tokens; the code stores them and no ADR records that choice

**Where:** `docs/research/google-sign-in.md:30`; `docs/research/google-sign-in.md:34`; `docs/research/google-sign-in.md:28`; `src/server/auth/index.ts:118`; `src/server/auth/index.ts:191`; `src/server/db/auth-schema.ts:39`

**What's wrong:** The research recommends nulling `accessToken`/`idToken` in `account.create.before`/`update.before` (open decision 5, "Recommended: not" storing). The only account hooks are `create.after`/`delete.after` for the cache, so Better Auth writes the access token and the ID token (plain text; `encryptOAuthTokens` is off) to `accounts` on every Google sign-in (node_modules/better-auth/dist/oauth2/link-account.mjs:197-199, 247-248). Nothing reads them. The doc also says to validate `locale` in the create hook; it is validated in `mapProfileToUser`. Of the seven open decisions, only linking has a code comment; none is noted in the doc.

**Simpler version:**

```
Either add to google-sign-in.md under the summary: "Outcome (2026-12-18): implemented as recommended, except Google's tokens are stored as Better Auth writes them (decision 5 not taken), and `locale` is checked in `mapProfileToUser`. Decisions: 1 sign-up allowed, 2 auto-link, 3 picture ignored, 4 no Google on previews, 6 no One Tap, 7 account's language via /api/signed-in." Or implement the recommendation (about 6 lines: `account: { create: { before }, update: { before } }` returning the data with `accessToken`, `idToken`, `refreshToken` set to null).
```

**Net lines removed:** about -1 · **Size:** S

**Changes behaviour:** No for the note. Implementing the recommendation would stop storing Google tokens (nothing reads them today).

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://www.better-auth.com/docs/concepts/users-accounts.md; `node_modules/better-auth/dist/oauth2/link-account.mjs`

**Verifier:** docs/research/google-sign-in.md:30 recommends stripping stored tokens in an account create/update hook and :40 lists it as open decision 5. src/server/auth/index.ts:118-121 has only `account.create.after`/`delete.after`; nothing in src sets `encryptOAuthTokens` or nulls tokens. better-auth 1.7.30 writes accessToken, refreshToken and idToken on link and on each sign-in (node_modules/better-auth/dist/oauth2/link-account.mjs:192-203, 245-250). Locale is validated in `mapProfileToUser` (index.ts:196-199), not the create hook as line 28 says. No ADR covers tokens.

**Corrections from verification:** The doc's line 3 says "This is research, not a decision record", so a mismatch with the recommendation is not in itself drift. The real finding is an unrecorded decision (Google tokens stored in plain text, unused). Implementing the recommendation is a behaviour change and belongs with the user; the outcome note adds 1 line.

<sub>Reported by: docs-8</sub>

---

### O7. local-databases.md section 4 no longer matches compose.yaml and the scripts

**Where:** `docs/research/local-databases.md:34`; `docs/research/local-databases.md:173`; `docs/research/local-databases.md:214`; `docs/research/local-databases.md:221`; `docs/research/local-databases.md:240`; `compose.yaml:20`; `compose.yaml:31`; `compose.yaml:45`; `package.json:18`

**What's wrong:** The research file's recommended compose file, .env.local and reset commands differ from what was built: SRH on port 8079 with token local_dev_token (now 8080 and local), a named postgres volume removed with `down -v` (now a .data/ bind mount removed by bun db:reset), and "Redis has no volume, so local sessions vanish" (Redis now snapshots to .data/redis so sessions survive). README.md is right; it links to this file.

**Simpler version:**

```
Replace the three code blocks and the Reset block in section 4 (lines 173-245) with one line: the setup now lives in compose.yaml, .env.example and the db:* scripts, which differ in port, token, volumes and Redis persistence. Fix 8079 on line 34.
```

**Net lines removed:** about 65 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Verifier:** docs/research/local-databases.md:34, 201, 204, 214, 221-222, 240 say port 8079, token local_dev_token, a named postgres volume removed with `down -v`, and Redis with no volume. compose.yaml has ./.data/postgres and ./.data/redis bind mounts, `--save 60 1`, port 127.0.0.1:8080 and SRH_TOKEN local; .env.example:7 uses 8080; package.json:16 db:reset does `rm -rf .data`.

**Corrections from verification:** compose.yaml lines: postgres volume :20, redis save :31, port :45 match. The file is a research record that marks its compose block 'Not tested', so replacing section 4's blocks with a pointer (about 65 lines) is the right size of fix; line 34's 8079 is only an example URL.

**Corrections on the same finding from another reviewer (`docs-13`):** `db:reset` is package.json:16, not :15 (15 is `db:down`). Research line numbers are off by one in places (port mapping at :201, token at :204 are about right). README links the doc for the Neon pooler caveat, right after giving the correct `.data/` facts, so the risk of a reader following the stale commands is small. The doc says it is research, not a decision record.

<sub>Reported by: db-7, docs-13</sub>

---

### O8. README Commands table has no test command (and no `bun start`)

**Where:** `README.md:80`; `package.json:10`; `package.json:21`

**What's wrong:** package.json has `test` (`bun --env-file=.env.local test`) and `start`, and neither is in the Commands table. The test one matters: plain `bun test` runs Bun's built-in runner without `.env.local`, so the script has to be run as `bun run test`, which nothing documents.

**Simpler version:**

```
Add rows:
| `bun run test`  | Run the tests against the local databases (not `bun test`, which skips `.env.local`) |
| `bun start`     | Serve the production build |
```

**Net lines removed:** about -2 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Verifier:** package.json:10 `start` and :21 `test` (`bun --env-file=.env.local test`) are absent from the Commands table at README.md:80-94. `bun test` invokes Bun's runner directly rather than the script, so the env file flag is skipped.

**Corrections from verification:** None. Net -2 lines.

<sub>Reported by: docs-3</sub>

---

### O9. README Structure block disagrees with the tree and with AGENTS.md's component rule

**Where:** `README.md:98`; `README.md:101`; `README.md:103`; `AGENTS.md (Component folders)`; `src/lib/canonical-email.ts:1`; `src/lib/glyph.ts:3`

**What's wrong:** `components/   Shared components`: AGENTS.md says components live in feature folders (`auth`, `consent`, `settings`, `ui`) and only site-wide ones sit at the top. `lib/   Code used in the browser`: `src/lib` is shared by browser and server (`canonical-email.ts` is used by the auth server, `glyph.ts` says "For the browser and the server alike"). `src/hooks/`, `src/test/`, `scripts/`, `drizzle/`, `GLOSSARY.md` and `.scratch/` are not listed.

**Simpler version:**

```
src/
  app/          Pages and API routes
  components/   Components, one folder per feature; ui/ is shadcn
  hooks/        React hooks
  i18n/         Languages and texts
  lib/          Code shared by the browser and the server
  server/       Server-only code: auth, database, emails, env
  test/         Tests and their fakes
drizzle/        Migrations
scripts/        Setup wizards
docs/           Decisions (adr/) and research
GLOSSARY.md     The app's own words
.scratch/       Issues and specs
```

**Net lines removed:** about -6 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Verifier:** README.md:98-106 says `components/ Shared components` and `lib/ Code used in the browser`. AGENTS.md puts components in feature folders (src/components has auth, consent, demo, settings, ui). src/lib/canonical-email.ts is imported by the auth server and src/lib/glyph.ts:3 says "For the browser and the server alike". src/hooks, src/test, scripts/, drizzle/, GLOSSARY.md and .scratch/ exist and are not listed.

**Corrections from verification:** Net is about -7 (6 lines become 13). The minimal fix is the two wrong descriptions; listing every folder is optional.

<sub>Reported by: docs-4</sub>

---

### O10. README says only sign-in codes are printed in development

**Where:** `README.md:49`

**What's wrong:** In development every code (sign-in, delete account, both email-change codes) and the changed-address notice go to the terminal, not only sign-in codes (code-email.tsx:28, email-changed-email.tsx:27). Someone testing the email change from the README alone would wait for an email.

**Simpler version:**

```
- In development, sign-in codes are printed in the terminal instead of emailed.
+ In development, emails are printed in the terminal instead of sent.
```

**Net lines removed:** about 0 · **Size:** S

**Changes behaviour:** No

**Confidence:** high (confirmed by the verifier)

**Verifier:** README.md:49 says only sign-in codes are printed. code-email.tsx:28 prints every purpose's code (sign-in, delete-account, confirm-email-change, pending-email-address) and email-changed-email.tsx:27 prints the changed-address notice.

<sub>Reported by: email-4</sub>

---

### O11. Glossary lists "canonical email" under Avoid, but it is the code's and ADR 0006's name for the mailbox key

**Where:** `GLOSSARY.md:29`; `src/lib/canonical-email.ts:9`; `src/server/db/auth-schema.ts:23`; `src/server/auth/index.ts:143`; `docs/adr/0006-gmail-addresses-compared-canonically.md:3`; `drizzle/20261217232232_add_email_canonical/migration.sql:1`

**What's wrong:** Mailbox says _Avoid_: canonical email, while the function is `canonicalEmail()`, the file `canonical-email.ts`, the field `emailCanonical`, the column `users.email_canonical`, and ADR 0006 writes "its canonical form". A reader following the glossary cannot find the concept in code.

**Simpler version:**

```
GLOSSARY.md:28-29: "... Elsewhere each spelling is its own mailbox (ADR 0006). In code a mailbox is told apart by its canonical form: `canonicalEmail()` and `users.email_canonical`.
_Avoid_: Inbox owner; "canonical email" as a name for the email address itself"
```

**Net lines removed:** about 0 · **Size:** S

**Changes behaviour:** No

**Confidence:** medium (confirmed by the verifier)

**Verifier:** GLOSSARY.md:29 lists "canonical email" under Avoid for Mailbox, and the glossary header says code uses the same words. Code has `canonicalEmail()` (src/lib/canonical-email.ts:9), `emailCanonical` (auth/index.ts:143, auth-schema.ts:23), column `email_canonical`, and ADR 0006 says "its canonical form" and is titled "compared canonically".

**Corrections from verification:** Code comments already describe it as "the mailbox the email address reaches", so the concept is findable; the tension is only the Avoid entry. Confidence medium rather than high: the Avoid may be meant for prose only. Glossary-only fix, no code change.

<sub>Reported by: docs-5</sub>

---

### O12. Glossary says to avoid "Device" for a session, and the sessions UI and its types are named "device" throughout

**Where:** `GLOSSARY.md:41`; `src/i18n/messages/en.json:185`; `src/i18n/messages/en.json:189`; `src/i18n/messages/en.json:195`; `src/i18n/messages/en.json:197`; `src/i18n/messages/en.json:200`; `src/i18n/messages/pl.json:184`; `src/server/auth/session-device.ts:4`; `src/server/auth/sessions.ts:12`

**What's wrong:** Session has _Avoid_: Device, logged-in device. The UI says "Sign out of other devices", "Sign out of this device?", "Unknown device", column "Device", and Polish titles the list "Zalogowane urządzenia" (logged-in devices); the code has `SessionDevice` / `sessionDevice()`. Either the rule is wrong for user-facing copy or the copy drifted.

**Simpler version:**

```
Cheapest fix, no visible change: GLOSSARY.md:40-41 "... Each remembers its device: the browser and system it runs on ... To people we call a session a device ("Sign out of other devices"); in code and issues it stays a session, and `SessionDevice` is only the browser and system pair.
_Avoid_: Login, logged-in device (in code and issues)"
```

**Net lines removed:** about 0 · **Size:** S

**Changes behaviour:** No (glossary wording only). Changing the UI strings instead would change visible text.

**Confidence:** medium (confirmed by the verifier)

**Verifier:** GLOSSARY.md:41 lists "Device" and "logged-in device" under Avoid for Session. en.json:185/186/195/197 say "Sign out of other devices", "Sign out of this device?", and pl.json:184 titles the list "Zalogowane urządzenia" (logged-in devices) where English says "Where you're signed in".

**Corrections from verification:** Narrower than stated. `SessionDevice`/`sessionDevice()` (session-device.ts:4, sessions.ts:12) are the browser-and-system pair, which matches the glossary's own "Each remembers the device's browser and system"; they are not a violation. The "Device" column (en.json:200) and "Unknown device" (189) label that pair too. Real drift is only the sign-out copy and the Polish title. Glossary-only fix as proposed changes nothing visible; confidence medium.

<sub>Reported by: docs-6</sub>

---

### O13. touch-target-sizing.md describes ui files that are no longer in the repo

**Where:** `docs/research/touch-target-sizing.md:35`; `docs/research/touch-target-sizing.md:263-265`; `docs/research/touch-target-sizing.md:276`

**What's wrong:** The research says "the local copies match" for `native-select.tsx` and plans classes for `toggle`, `checkbox`, combobox items and `native-select-wrapper`. Commit f0d2433 removed those components; src/components/ui has no native-select, toggle, checkbox or combobox. The recommended `tap-scale` / `tap-text` utilities are also not in globals.css, which is fine for research but the doc reads as if the files exist.

**Simpler version:**

```
Line 35: name only input.tsx and button.tsx. Lines 263-265 and 276: drop the removed components from the table and the native-select note, or add one line at the top: "native-select, toggle, checkbox and combobox were removed after this was written".
```

**Net lines removed:** about 2 · **Size:** S

**Changes behaviour:** No.

**Confidence:** high (confirmed by the verifier)

**Verifier:** docs/research/touch-target-sizing.md:35 says the local native-select.tsx matches; lines 263-265 list toggle, checkbox, combobox items and native-select.tsx; line 276 describes native-select-wrapper. src/components/ui has no native-select, toggle, checkbox or combobox file (it has radio-group, switch, textarea, select, dropdown-menu). `tap-scale`/`tap-text` are not in globals.css.

**Corrections from verification:** Commit f0d2433 removed only src/components/ui/native-select.tsx; it did not remove toggle, checkbox or combobox, so do not attribute those to that commit. A research file is a point-in-time record, so the one-line note at the top is the proportionate fix; low value.

**Corrections on the same finding from another reviewer (`docs-14`):** The recommendation is on line 20, not 21. Section 7 (line 228) does say option C by `data-slot` "was tried in this repo on 2026-12-15 and removed", so the doc is not silent about an attempt; what it lacks is a statement that the class-based C' was never applied. The doc says it is research, not a decision record, so "not adopted" should be written only if the user confirms it was dropped rather than still pending. Confidence medium.

<sub>Reported by: ui-lib-7, docs-14</sub>

---

### O14. docs/agents name skills and a file layout the repo does not follow

**Where:** `docs/agents/domain.md:14`; `docs/agents/issue-tracker.md:9`; `docs/agents/issue-tracker.md:23`; `.scratch/c15t-script-warning/upstream-issue.md:1`; `src/components/language-switcher.tsx:25`

**What's wrong:** issue-tracker.md says a feature folder holds `spec.md` and `issues/NN-slug.md` files with a `Status:` line. `.scratch/c15t-script-warning/upstream-issue.md` is neither (no `issues/`, no number, no `Status:`), and code links to it. domain.md and issue-tracker.md refer to `/grill-with-docs`, `/improve-codebase-architecture` and `/wayfinder`; the installed mattpocock skills are `domain-modeling`, `grilling`, `codebase-design` and others, with none of those three names.

**Simpler version:**

```
issue-tracker.md, add to Conventions: "- Drafts of issues for other projects' trackers sit beside them as `.scratch/<feature-slug>/upstream-issue.md`, with no `Status:` line". domain.md:14: "The `/domain-modeling` skill creates them lazily ..." (drop the two skill names). Drop the "Wayfinding operations" section if `/wayfinder` is not installed.
```

**Net lines removed:** about 8 · **Size:** S

**Changes behaviour:** No

**Confidence:** low (the verifier could not confirm it)

**Verifier:** Facts in the repo hold: issue-tracker.md:8-10 describe `spec.md` and `issues/NN-slug.md` with a `Status:` line; `.scratch/c15t-script-warning/upstream-issue.md` has no `issues/` folder, number or `Status:` and is linked from src/components/language-switcher.tsx:24; domain.md:14 names `/grill-with-docs` and `/improve-codebase-architecture`, issue-tracker.md:23 names `/wayfinder`. This session's installed mattpocock skills are diagnosing-bugs, tdd, prototype, research, domain-modeling, codebase-design, code-review, pr, wizard, grilling, writing-for-agents: none of the three. But installed skills are machine state, not repo state, and docs/agents/*.md are the mattpocock skills' own setup template, so whether the names are stale or belong to another plugin version cannot be settled from the repo.

**Corrections from verification:** language-switcher.tsx line is 24, not 25. The "Wayfinding operations" section is 10 lines (issue-tracker.md:21-30). Editing these files diverges from the upstream template that a later setup run may rewrite; the only repo-internal inconsistency is the upstream-issue draft, fixed by one added Conventions line (net -1), not +8 removed. Keep confidence low.

<sub>Reported by: docs-15</sub>

## Concept rework

Listed by how much each would simplify the codebase overall.

### K1. One way to confirm a settings action with a code: check the code in place, no second sign-in

> The largest simplification on offer. Corrected saving is about 25 to 30 lines of `src`, and it removes bug B3, the wrappers in B1 and the cookie code in R2.

**The concept now:** "Prove the inbox before a sensitive action" is built two ways. Changing the email address mails an `email-verification` code that Better Auth checks in place. Deleting the account and disconnecting Google mail a real `sign-in` code and sign in a second time (`signInAgain`) only to get a session younger than Better Auth's default `freshAge` of one day. That second sign-in is the cause of: the leftover session listed twice (auth-core-3 / auth-account-1 / lib-better-auth-1), the hand-carried Set-Cookie to Cookie conversion in actions.ts:198-202, the try-first-then-fall-back shape of `disconnectGoogle` (`unlinkGoogle` returning "notFresh"), a "delete your account" email that carries a working sign-in code, and `userSessions` reading `internalAdapter.listSessions` with a type cast because `auth.api.listSessions` refuses sessions older than a day (sessions.ts:20-32, with a test only for that). Codes are issued through three layers (`emailUserCode`, `emailCode`, `sendCurrentEmailCode`) and none counts sends, so the code can be guessed with a session alone (cross-1).

**Files:** `src/server/auth/user-code.ts`, `src/server/auth/actions.ts`, `src/server/auth/email-change.ts`, `src/server/auth/sessions.ts`, `src/server/auth/index.ts`, `src/test/sessions.test.ts`, `src/test/email-change.test.ts`, `docs/research/account-deletion.md`

**Proposed design:**

```
Make user-code.ts the one deep module for a signed-in user's code, with two functions:

  emailUserCode(user: { id, email, locale }, purpose): Promise<{ codeSent: true } | { error: "tooManyCodes" }>
    // counts sends per user with secondaryStorage.increment, always type "email-verification"
  confirmUserCode(user, code): Promise<{ error?: CodeError }>
    // auth.api.verifyEmailOTP({ body: { email: user.email, otp: code } }) mapped through codeErrorFor

and set `session: { freshAge: 0 }` in the auth config, so the code, not the session's age, is the gate. Then:
- deleteAccountWithCode = confirmUserCode, then auth.api.deleteUser with the request's own headers.
- disconnectGoogleWithCode = confirmUserCode, then unlinkAccount. disconnectGoogle keeps today's "no code within a day of signing in" with one line: `Date.now() - session.session.createdAt < day ? unlink : emailUserCode(...)`.
- sendEmailChangeCode calls emailUserCode directly (same type `verifyCurrentEmail` already checks); `emailCode` and `sendCurrentEmailCode` go.
- sessions.ts uses auth.api.listSessions({ headers }); the cast and the day-old-session test go.
- Add "/unlink-account" and "/list-sessions" to disabledPaths: over HTTP they would otherwise lose their freshness check.

Proof in the installed better-auth 1.7.30: freshSessionMiddleware skips the check when freshAge is 0 (node_modules/better-auth/dist/api/routes/session.mjs:331-344); deleteUser does the same (node_modules/better-auth/dist/api/routes/update-user.mjs:345); verifyEmailOTP consumes an `email-verification` code through atomicVerifyOTP and creates no session unless `emailVerification.autoSignInAfterVerification` is set, which it is not (node_modules/better-auth/dist/plugins/email-otp/routes.mjs:255-330, 727-748); createVerificationOTP is server-only (routes.mjs:112); SecondaryStorage.increment exists (node_modules/@better-auth/core/dist/db/type.d.mts:160-171). Docs: https://better-auth.com/docs/plugins/email-otp and https://better-auth.com/docs/concepts/session-management (freshAge).
```

**Why it's better:** Goes away: signInAgain and its cookie handling, the second session and the bug it causes, the "notFresh" result and its catch, the two wrapper layers, the internalAdapter read with its cast, the day-old-session test, and the need for applySetCookies in actions.ts. The "delete your account" email no longer contains a code that signs in. The send limit lands in the only place codes are made, which closes the unlimited-guess bug for all three flows at once. Three server flows end up with one shape: start = emailUserCode, confirm = confirmUserCode + the Better Auth call.

**Net lines removed:** architect's estimate 40; see the verifier's corrected figure below

**Cost and risk:** No schema or data migration. Not run: verify with tests before relying on it. Risks: (1) verifyEmailOTP also writes `emailVerified: true` and the same email to the user, which passes through the user.update.before hook (recomputes emailCanonical to the same value) and refreshes the session cache; harmless but a write per confirmation. (2) All three flows now share the `email-verification` identifier, so asking for a delete code replaces a pending current-address code for an email change, and a code mailed for one settings action would confirm another; both need the same inbox and the same session, so nothing is gained by an attacker, but it must be a conscious choice. (3) With freshAge 0, forgetting the two new disabledPaths would let a stolen cookie list session tokens or unlink Google over HTTP. (4) The hourly or per-minute send limit needs the `tooManyCodes` text to match its window. (5) /email-otp/verify-email stays open over HTTP; it can only consume codes our server made.

**In steps:** Yes, three steps. First: move the send counter and the `{ codeSent: true }` answer into emailUserCode and delete `emailCode` and `sendCurrentEmailCode` (this is cross-1 and is safe on its own). Second: add freshAge 0 plus the two disabledPaths, and switch sessions.ts to auth.api.listSessions. Third: replace signInAgain with confirmUserCode in the two actions and add tests for delete and disconnect, which have none today.

**Changes behaviour:** Visible flows stay the same: same dialogs, same emails, same one-day rule for disconnecting Google without a code. Differences: after disconnecting with a code the sessions list no longer shows this browser twice (a bug fix); the browser keeps its existing session, so its "Signed in" date no longer jumps to now; a code from a "delete your account" or disconnect email can no longer be typed into the sign-in form, and a sign-in code no longer confirms a deletion; asking for too many codes answers `tooManyCodes`.

**Confidence:** medium (confirmed by the verifier)

**Verifier:** Description of the current design is accurate: actions.ts:168-174 (emailCode), 188-206 (signInAgain with Set-Cookie to Cookie at 198-202), 237-257 (unlinkGoogle returning "notFresh"), sessions.ts:24-32 (internalAdapter.listSessions with a type annotation), email-change.ts:17-23 (sendCurrentEmailCode), user-code.ts has no send counter. Library claims check out in better-auth 1.7.30: freshSessionMiddleware skips at freshAge 0 (dist/api/routes/session.mjs:334-346), deleteUser the same (dist/api/routes/update-user.mjs:345), only three places read freshAge (session.mjs, update-user.mjs, context/create-context.mjs:150) and only /list-sessions and /unlink-account use freshSessionMiddleware; verifyEmailOTP uses atomicVerifyOTP and makes no session without autoSignInAfterVerification (dist/plugins/email-otp/routes.mjs:255-330); createVerificationOTP is serverOnly (routes.mjs:112); src/server/auth/secondary-storage.ts already implements increment; "tooManyCodes" already exists in src/lib/email-code.ts. I ran the mechanism on the installed package with a standalone instance (memory adapter, freshAge 0, the three disabledPaths): /private/tmp/claude-501/s/363104129170/scratchpad/agents/verify-concepts/concepts.test.ts, 2 pass. Output: HTTP /list-sessions 404 while auth.api.listSessions works on a two-day-old session; wrong code -> INVALID_OTP; the email-verification code posted to /sign-in/email-otp -> 400; right code -> token null, no Set-Cookie, still one session; code reused -> INVALID_OTP; auth.api.deleteUser on the two-day-old session -> success. Not run against the repo's own config (Redis sessions), so the last step still needs the repo tests the proposal asks for.

**Corrections from verification:** 1) Missed behaviour change: disconnectGoogle mails the code with purpose "sign-in" (actions.ts:267), whose text is "Your sign-in code... Enter this code to sign in" (en.json:69-73). After the rework that code cannot sign in, so "same emails" is wrong: it needs a new CodeEmailPurpose with en and pl text (about +10 lines) or the email lies. 2) Do not delete the day-old-session test (sessions.test.ts:102-118): it becomes the only guard that freshAge stays 0; only its comment changes. 3) Line estimate: src without tests is about -25 to -30 (remove signInAgain 24, emailCode about 10, sendCurrentEmailCode 8, unlinkGoogle catch about 8, sessions.ts about 4; add confirmUserCode about 10, counter about 10, config about 5, email purpose about 10). With the new delete and disconnect tests the repo total grows. 40 is too high. 4) sessions.ts still needs getSession for the current session's id, so userSessions stays, two calls; whether the type annotation can go was not compiled (the endpoint's return type does include InferDBFieldsFromOptions<Option["session"]>, dist/api/routes/session.d.mts:253-262). 5) Risk (5) can be closed for free: add "/email-otp/verify-email" to disabledPaths too; auth.api calls skip disabledPaths (shown by the test). Otherwise anyone who knows the email address can burn the 3 tries of a pending settings code without a session. 6) freshAge 0 is global: a later Better Auth release that gates a new endpoint with freshSessionMiddleware would be open by default; Better Auth's docs call 0 not recommended unless deletion is verified another way (quoted in docs/research/account-deletion.md, section 1). Worth a comment next to the setting. 7) Docs to update, not listed: the "What was built" paragraph of docs/research/account-deletion.md, the comment at index.ts:40-43, actions.ts:157-159 and 232-234. 8) email-change.test.ts:22,46 imports sendCurrentEmailCode and must switch to emailUserCode.

---

### K2. One rule for what the browser may write over Better Auth's HTTP endpoints

> Fixes bug B2 with one rule. Lines are about even; the gain is that new fields are closed over HTTP by default.

**The concept now:** Mutations follow a clear model, signed-out flows through authClient and signed-in changes through Server Actions, with one exception: `/api/auth/update-user` stays open over HTTP for the language switcher's beacon, which sends only `{ locale }`. Every other user field then needs its own guard against that path. `image` has one in `databaseHooks.user.update.before`; `name` and `lastName` have none, so the trim and 100-character rules in the `updateProfile` action are skipped by a direct POST (auth-core-2 / auth-account-2 / lib-better-auth-2). `/sign-in/email-otp` likewise accepts `name`, `lastName` and `image` for a new account, patched field by field in `user.create.before` (`image: null`). The model is "deny the fields we remember".

**Files:** `src/server/auth/index.ts`, `src/server/auth/actions.ts`, `src/hooks/use-switching-language.ts`, `docs/adr/0003-serve-glyphs-from-a-route.md`, `docs/adr/0004-store-photos-in-vercel-blob-for-now.md`

**Proposed design:**

```
State the rule once, in the `hooks.before` middleware that already exists in index.ts, as an allow-list per path for requests that come over HTTP:

  const httpBody = { "/update-user": ["locale"], "/sign-in/email-otp": ["email", "otp", "locale"] };
  const allowed = httpBody[ctx.path];
  if (allowed && ctx.request && Object.keys(ctx.body ?? {}).some((key) => !allowed.includes(key)))
    throw new APIError("BAD_REQUEST", ...);

Then the Server Actions are the only door for name, last name, handle and avatar, and their zod schema (`profileUpdate`) is the one place those rules live. Remove the `image` branch from `user.update.before` and `image: null` can stay in `create.before` only for Google's picture. Server calls through `auth.api` carry no `ctx.request`, which is the same test the current image guard relies on (index.ts:96).
```

**Why it's better:** The three-reviewer name bug is fixed without copying the name rules into the auth config, the image guard becomes a case of the general rule instead of a special hook, and a field added later (bio, pronouns) is closed over HTTP by default instead of open until someone remembers. The long comment at index.ts:92-94 ("Server code that calls auth.api.updateUser with an image must check it the same way") shrinks to one sentence about the allow-list.

**Net lines removed:** architect's estimate 0; see the verifier's corrected figure below

**Cost and risk:** No data migration. Lines are about even: the gain is one rule instead of per-field guards. Risks: the sign-in form or auth client might send a body key not in the list (check what `authClient.signIn.emailOtp` and the beacon really post, for example `callbackURL` or `rememberMe`); not run. Existing rows with over-long or blank names written through the open path, if any, stay as they are. The consequence lines of ADR 0003 and ADR 0004 that describe the image hook need rewording, the decisions themselves stand.

**In steps:** Yes. First step: add the `/update-user` allow-list and delete the image branch of `update.before`, with a test that POSTs `{ name }` and `{ image }` with a session cookie and expects 400 while `{ locale }` succeeds. Second: the same for `/sign-in/email-otp`.

**Changes behaviour:** No change for people using the app. A hand-made POST to /api/auth/update-user with anything but `locale` is now refused, as is a sign-up body with extra fields.

**Conflicts with:** None in substance; the consequence bullets of ADR 0003 and ADR 0004 that name the `user.update.before` image hook would need rewording

**Confidence:** medium (confirmed by the verifier)

**Verifier:** Current design is as described: /update-user takes any record (better-auth dist/api/routes/update-user.mjs: body z.record(any), then name, image and parsed additional fields are written), so the trim and 100-character rules of profileUpdate (actions.ts:30-34) are skipped over HTTP; only image is refused, in user.update.before (index.ts:95-98). /sign-in/email-otp accepts name, image and any extra key for a new account (dist/plugins/email-otp/routes.mjs:330-338, 382-392). The real callers send only allowed keys: the beacon sends { locale } (src/hooks/use-switching-language.ts:8-12), the sign-in form sends { email, otp, locale } (src/components/auth/sign-in-form.tsx:76-80), the test helper the same (src/test/sign-in.ts:24). I ran the proposed middleware on the installed better-auth 1.7.30 with a standalone instance: /private/tmp/claude-501/s/363104129170/scratchpad/agents/verify-concepts/concepts.test.ts. Output: sign-up with name+image -> 400 and the code is not used up (the next post with locale signs in); HTTP /update-user [name] -> 400, [image] -> 400, [locale,name] -> 400, [locale] -> 200; auth.api.updateUser({ name, image }) with headers succeeds; the hook saw hasRequest true for the four HTTP calls and false for the auth.api call, so ctx.request is the right test.

**Corrections from verification:** 1) Also closes handle changes by a hand-made POST to /update-user with { username } (today the username plugin validates and accepts them); covered by "anything but locale" but worth naming. 2) Trade to state: the image guard today sits in a database hook and so covers every HTTP path that updates a user; the allow-list covers only the two listed paths. In 1.7.30 no other open path writes name or image on update, but a path added later is not covered by default. 3) Lines: about +2, not 0 (map and check about 7 lines in, image branch and its comment about 6 out). 4) The refusal runs before the code check on /sign-in/email-otp, so it does not burn a try. 5) Not run against the repo's own auth config; the first-step test the proposal describes should go in src/test.

---

### K3. Photo cleanup: delete the photo that was replaced, sweep the folder only when the account is deleted

> Fixes bug B7. Adds 3 to 5 lines; the gain is correctness and one fewer Blob list call per change. Conflicts with a consequence in ADR 0004.

**The concept now:** Every avatar change runs `deletePhotos(userId, keep)`: list the account's folder in Vercel Blob and delete everything except the URL this request just wrote. The concept is "I am the only save in flight", which is false with two tabs or devices: the earlier save's cleanup can delete the later save's photo, leaving `users.image` pointing at a deleted file (auth-account-4 / lib-misc-1). It also costs a list call, an advanced operation on the free plan, on every change including picking a glyph or removing the avatar.

**Files:** `src/server/auth/avatar-photos.ts`, `src/server/auth/actions.ts`, `src/server/auth/index.ts`, `docs/adr/0004-store-photos-in-vercel-blob-for-now.md`

**Proposed design:**

```
Two functions in avatar-photos.ts with separate jobs:

  deletePhoto(url: string | null | undefined)   // del(url) when it is a photo URL of ours, never throws
  deletePhotos(userId)                          // list + del of the whole folder, for user.deleteUser.afterDelete only

replaceAvatar calls `after(deletePhoto(user.image))` with the avatar it replaced (the session already has it); uploadPhoto, when saving the user fails, calls `after(deletePhoto(url))` for the file it just stored. `@vercel/blob` 's `del` takes a URL (already used with URLs today).
```

**Why it's better:** The cleanup no longer depends on what else is in the folder, so overlapping saves cannot delete each other's file; the worst case becomes one orphan file until the account is deleted. The `keep` parameter, the filter, and a list call per change go away from the common path. `deletePhoto` needs a way to tell a photo from a glyph URL, which is one comparison on the URL.

**Net lines removed:** architect's estimate 3; see the verifier's corrected figure below

**Cost and risk:** No migration. A lost overlap now leaves an orphan file (stored bytes on a 1 GB free plan) where today the folder sweep would have removed it; orphans go when the account is deleted. If the session's `user.image` is stale (changed in another tab since the cookie cache was written) the wrong old file is targeted, which again leaves an orphan, not a broken avatar. ADR 0004's second consequence bullet must be edited.

**In steps:** One step; small enough to do at once, together with the ADR line.

**Changes behaviour:** No visible change, apart from the broken-avatar case no longer happening.

**Conflicts with:** docs/adr/0004-store-photos-in-vercel-blob-for-now.md, consequence 2 ("Every avatar change clears that folder except the current photo ... That costs a list call ... per change")

**Confidence:** high (confirmed by the verifier)

**Verifier:** Current design is as described: replaceAvatar runs after(deletePhotos(user.id, image)) on every change (actions.ts:102), deletePhotos lists the folder and deletes all but `keep` (avatar-photos.ts:39-47), so an earlier save's sweep that lists after a later save's put deletes the later photo, while users.image ends up pointing at it. Not reproduced with a test (it needs two interleaved requests), but the order put B, list A, del B, update B is plainly possible since each sweep runs in after(). The proposed design works: del takes a single URL (node_modules/@vercel/blob/dist/index.d.ts:72-78), the session's user.image is read from Redis on each action because no cookie cache is configured (index.ts:164-170), and with overlapping saves the worst case is an orphan file, never a deleted current photo. The repo's own research already recommended this shape: docs/research/profile-avatars.md:181 ("On replace: after image is saved, delete the previous key if it's one of ours. Deletes are free"). The ADR conflict (0004, consequence 2) is stated.

**Corrections from verification:** 1) Lines: about +3 to +5, not -3. deletePhotos loses one parameter and one filter, deletePhoto adds a doc comment, a photo check and its own try/catch. The gain is correctness and one fewer advanced operation per change, not length. 2) The photo check should compare against the user's folder, so the signature is better deletePhoto(userId, url) with url?.includes(folderOf(userId)); glyph URLs are relative (/avatars/glyphs/<seed>.svg, src/lib/glyph.ts:6) so new URL() on them throws. 3) The test mock of del iterates its argument (src/test/preload.ts:39-41: for (const url of urls)), so del("https://...") would loop over characters and delete nothing; call del([url]) or fix the mock. 4) Edge case that changes: today a sweep also removes files left by a crashed save or a failed delete on the next avatar change; after the rework they stay until the account is deleted. Small files (512px WebP), so low risk on the 1 GB plan, but it is a real loss of self-healing and the ADR line should say so. 5) Two overlapping saves both delete the same old URL; whether del throws on a missing blob is not stated in the SDK types, but the try/catch makes it harmless.

---

### K4. Settings dialog: 'did we open it' kept in memory, not in history.state

> Low confidence: the verifier found a hole in the design as written (the flag goes stale on browser Back) and gave the fix, a reset on `popstate`. With it the saving is about 0 to 3 lines.

**The concept now:** Whether settings is open lives in the URL (`?settings=<tab>`), and whether this page opened it (so closing should go Back) lives in a marker in `history.state`. Every writer must keep the marker alive: tab changes bypass nuqs with a hand-written replaceState because nuqs' Next adapter writes null state, and useRedirectError hand-writes replaceState "to keep the entry's state". The marker still does not survive: Next rewrites the entry without custom state after any Server Action that calls refresh(), so after the first save closing leaves a duplicate history entry (settings-ui-2). Four findings (settings-ui-2, settings-ui-8, lib-nuqs-1, lib-nuqs-2) pull in different directions because of this one marker.

**Files:** `src/components/settings/settings-dialog.tsx`, `src/hooks/use-redirect-error.ts`

**Proposed design:**

```
Keep the URL as the only stored state and hold the marker as a module variable in settings-dialog.tsx:

  let openedHere = false;
  export function openSettings(tab) { openedHere = true; window.history.pushState(null, "", urlWith(tab)); }
  // close
  if (openedHere) { openedHere = false; window.history.back(); } else setTab(null);
  // tab change
  onValueChange={setTab}        // nuqs, replace is its default

A module variable survives refresh() (no document reload) and is false after a hard load, which is exactly the "opened from a link" case. use-redirect-error.ts no longer has to preserve state, so lib-nuqs-1 (useQueryStates clearing both keys) applies, or it keeps its own replaceState with `null`.

I considered and rejected making settings an intercepted route like sign-in (`@modal/(.)settings/[tab]`): it would let the router own Back and load the Account tab only when opened, but a hard load, the Google connect return, and the language field's full page load inside the dialog would all land on a full settings page instead of the dialog over the page, and it is not fewer lines.
```

**Why it's better:** The marker no longer has to be threaded through every history write, so the two nuqs bypasses and their comments go, the state-preserving comment in use-redirect-error.ts goes, and Back-closes keeps working after a save. nuqs then does every write except the open (which must be callable outside React), so the question of dropping nuqs becomes a plain dependency choice instead of a workaround.

**Net lines removed:** architect's estimate 6; see the verifier's corrected figure below

**Cost and risk:** No data. Edge cases to check in a browser: after a hard reload of a page whose entry was pushed by openSettings, closing replaces the URL instead of going Back and leaves one duplicate entry (today that case works until the first save); Forward into a settings entry after closing with Back leaves `openedHere` false, so closing replaces, which is safe. Not run.

**In steps:** One step: the variable, the two branches, and `onValueChange={setTab}`. A second, optional step is lib-nuqs-1 in use-redirect-error.ts.

**Changes behaviour:** Closing settings goes Back after a save too (today it stops doing so after the first save). After a hard reload with settings open, closing no longer goes Back.

**Confidence:** low (the verifier could not confirm it as written)

**Verifier:** The description of today's code is accurate: the marker is in history.state (settings-dialog.tsx:38, 59, 64-65), nuqs' Next adapter writes null state (node_modules/nuqs/dist/impl.app-DV95crWs.js:61: updateMethod.call(history, null, ...)), and use-redirect-error.ts:19-20 keeps state for the dialog. The claimed bug is consistent with Next 16.5.3's source: a Server Action's result goes through navigate/navigateToKnownRoute (dist/client/components/router-reducer/reducers/server-action-reducer.js:335-346) to completeSoftNavigation, which sets preserveCustomHistoryState: false (dist/client/components/app-router-state.js:527), and the history updater then replaces the entry's state without custom keys (dist/client/components/app-router.js:95-110). Not run in a browser (no dev server allowed), so the bug stays source-read only. The proposed design as written has a hole the marker does not have: a module variable is one flag for the whole document, while the marker is per history entry. It goes stale-true whenever the dialog closes without onOpenChange (browser Back, or a soft navigation away). Reproduction of the wrong result: hard-load Y?settings=privacy from an outside link (flag false); follow a soft link to another page; openSettings there (flag true); press Back (dialog closes, flag stays true); press Back again to Y?settings=privacy; close the dialog: openedHere is true, so history.back() leaves the site. That is exactly the case the comment at settings-dialog.tsx:58 guards against.

**Corrections from verification:** 1) Needs a reset on traversal, e.g. a popstate listener that sets openedHere = false (flag is then true only between openSettings and the next Back or Forward). With it the design is safe: the worst case is a duplicate entry. That adds 2 to 4 lines, so net is about 0 to -3, not -6. 2) onValueChange={setTab} is not a drop-in: Base UI calls onValueChange(value, eventDetails) and nuqs' setter takes (value, options), so the details object would be passed as nuqs options; write (tab) => setTab(tab). 3) Extra behaviour change not listed: Back then Forward into the entry openSettings pushed, then close, replaces instead of going Back once the popstate reset is in (today it goes Back). 4) The listed hard-reload change is right: after reloading with settings open, closing replaces and leaves one duplicate entry, where today it goes Back until the first save. 5) use-redirect-error.ts keeps working unchanged; only its comment at line 19 becomes untrue. No ADR conflict.

## Worth reconsidering

Recorded decisions and deliberate choices. None is counted as a defect.

### W1. Keeping Better Auth's default `freshAge` and signing in again to satisfy it

> This is concept rework 1 seen as a recorded choice (docs/research/account-deletion.md, section 5).

**Where:** `src/server/auth/actions.ts:157-283`; `src/server/auth/sessions.ts:20-32`; `src/server/auth/index.ts:164-170`; `src/test/sessions.test.ts:102-118`

**What's wrong:** Two workarounds come from keeping Better Auth's default `freshAge` of one day. Delete and disconnect mail a sign-in code and sign in a second time only to get a fresh session (`signInAgain`, with the leftover-session bug above). The sessions list reads `internalAdapter.listSessions` with a type cast, because `auth.api.listSessions` refuses sessions older than a day. Email change already confirms with a code Better Auth checks directly, with no new session, so the app has two ways of doing one thing.

**What dropping it looks like:**

```
Not run. `session: { freshAge: 0 }` turns the freshness checks off (documented), and the code becomes the one gate, checked without signing in:

// start: emailUserCode(user, "email-verification", purpose)
// confirm: consumes the code, creates no session
await auth.api.verifyEmailOTP({ body: { email: user.email, otp: code } });
await auth.api.deleteUser({ body: {}, headers: requestHeaders });   // or unlinkAccount

`signInAgain` and its cookie handling go, `userSessions` becomes `auth.api.listSessions({ headers })`, and the day-old-session test goes with it. Needed alongside: add `/unlink-account` and `/list-sessions` to `disabledPaths` (over HTTP they would no longer need a fresh session), and either keep the one-day rule for disconnect by hand (`Date.now() - session.createdAt < day`) or always ask for the code.
```

**Net lines removed:** about 20 · **Size:** M

**Changes behaviour:** Yes. Better Auth's own freshness guard is gone, so the app's code check is the only thing between a session and deleting or unlinking (it already is in practice: both HTTP paths for delete are disabled). A code mailed for changing the email address would also be accepted by the delete dialog, as a sign-in code is today. Disconnect keeps its within-a-day shortcut only if that rule is written by hand. What it would cost to keep things as they are: the three extra lines of the bug fix above, and the two workarounds stay.

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://www.better-auth.com/docs/concepts/session-management.md; https://www.better-auth.com/docs/plugins/email-otp.md; `node_modules/better-auth/dist/api/routes/session.mjs:326-346`; `node_modules/better-auth/dist/api/routes/update-user.mjs:345-349`; `node_modules/better-auth/dist/plugins/email-otp/routes.mjs (verifyEmailOTP)`

**Verifier:** The library facts hold in 1.7.30: freshAge 0 skips freshSessionMiddleware (api/routes/session.mjs:340) and deleteUser's own check (update-user.mjs:345); listSessions and unlinkAccount are the fresh-gated endpoints (session.mjs:353, account.mjs:277); verifyEmailOTP consumes an 'email-verification' code with atomicVerifyOTP and creates no session unless autoSignInAfterVerification is set (email-otp/routes.mjs:255-330). The two workarounds exist as described (signInAgain at actions.ts:188-206; internalAdapter.listSessions with a cast at sessions.ts:24-32), and email change already confirms without a new session. Correctly filed as 'Worth reconsidering' with its behaviour changes stated; not run by the reviewer or by me.

**Corrections from verification:** Codes become interchangeable in both directions, not one: a deletion or disconnect code (now type email-verification) would also pass as the current-address code in requestEmailChange. verifyEmailOTP also writes the user (`updateUser(id, { email, emailVerified: true })`), which runs the user.update.before hook and re-sets emailCanonical: harmless but a write. /email-otp/verify-email is a public HTTP path; a signed-out caller with the code could burn it, nothing more. The estimate of 20 lines is a guess until written: disabledPaths entries and a hand-written one-day rule for disconnect come back. Keep medium-to-low confidence.

<sub>Reported by: lib-better-auth-6</sub>

---

### W2. `hasGoogleSignIn` is a `use cache` function with tag invalidation wired through Better Auth hooks, but the prefetch it is cached for can never include it

**Where:** `src/server/auth/sign-in-methods.ts:6-32`; `src/server/auth/index.ts:16`; `src/server/auth/index.ts:23-29`; `src/server/auth/index.ts:117-121`; `src/server/auth/actions.ts:232-234`; `src/components/settings/account-settings.tsx:16-18`; `src/components/settings/sessions-settings.tsx:21`; `src/app/[locale]/layout.tsx:78-80`; `src/test/preload.ts:12-14`

**What's wrong:** The comment says the answer is cached "so prefetches have it". But `AccountSettings` renders `SessionsSettings` in the same `<Suspense>` (the only one, in layout.tsx:78), and that component does `await io()`, which the docs say excludes it from every prerender and prefetch. So the whole settings dialog falls back in any prefetch regardless, and it lives in the root layout, which is never navigated into client-side anyway (language switch and sign-in are full page loads). What the cache really saves is one indexed query (`accounts_userId_idx`) per request-time render for a signed-in user, at the cost of a cache tag, `forgetGoogleSignIn`, `onGoogleAccountChange`, two database hooks, a test mock of `revalidateTag`, and a hidden rule that disconnecting refreshes the page only as a side effect of the tag being dropped.

**What dropping it looks like:**

```
// sign-in-methods.ts: plain query, no cacheTag / revalidateTag / forgetGoogleSignIn
export async function hasGoogleSignIn(userId: string) {
  const [google] = await db.select({ id: accounts.id }).from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "google"))).limit(1);
  return google !== undefined;
}
// index.ts: delete onGoogleAccountChange and databaseHooks.account
// actions.ts: disconnectGoogle / disconnectGoogleWithCode call refresh() on success, like every other action
// test/preload.ts: delete the next/cache mock
```

**Net lines removed:** about 25 · **Size:** S

**Changes behaviour:** What users see: none (connecting returns through a full navigation, disconnecting refreshes explicitly). Cost of dropping it: one extra indexed SELECT on each request-time layout render for signed-in users when Google sign-in is configured. It also removes a staleness risk: today the tag is the only thing keeping the row and the cached answer in step.

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/next/dist/docs/app/api-reference/functions/io.md (code after io() is excluded from every prerender and prefetch)`; `node_modules/next/dist/docs/app/api-reference/functions/revalidateTag.md`; `node_modules/next/dist/docs/app/guides/authentication-with-cache-components.md (step 4)`; `node_modules/next/dist/docs/app/api-reference/functions/refresh.md`

**Verifier:** Facts check out: sign-in-methods.ts:13-32 is a `use cache` + cacheTag function with forgetGoogleSignIn; auth/index.ts:16, 23-29, 117-121 wire it through databaseHooks.account; actions.ts:232-234 says disconnecting refreshes only because the tag is dropped; test/preload.ts:12-14 mocks revalidateTag only for this. account-settings.tsx renders SessionsSettings with no inner Suspense, sessions-settings.tsx:21 does `await io()`, and io.md line 96 says code after it is excluded from every prerender, build-time or prefetch, so the only Suspense (layout.tsx:78) falls back in any prefetch and the cached answer cannot be in one. No ADR or research doc records the cache as a decision. Correctly filed as Worth reconsidering, with the cost (one indexed SELECT per request-time render) stated.

**Corrections from verification:** Estimate of ~25 net lines is about right (sign-in-methods.ts about -13, auth/index.ts about -13, preload.ts -3, actions.ts +2 for refresh() in disconnectGoogle and disconnectGoogleWithCode). The sketch must add those two refresh() calls or disconnecting stops updating the row; the finding says so. partialPrefetching is on (next.config.ts:54), which is what the comment's 'prefetches' refers to; the argument still holds because of io().

<sub>Reported by: lib-next-2</sub>

---

### W3. The proxy's guest-only redirect: a cookie sniff plus an HTTP request to the app itself, for one page

**Where:** `src/proxy.ts:11-35`; `src/proxy.ts:37-74`

**What's wrong:** About 45 of the proxy's 79 lines (`guestOnlyPages`, `signedInPath`, `browserOrigin`, `isSignedIn`) exist so a signed-in visitor who loads `/sign-in` directly is sent away with a 307. It costs a self-fetch to `/api/auth/get-session` on `NEXT_PUBLIC_ORIGIN` (which, in development with `NGROK_URL` set but the tunnel not running, cannot answer, so the check silently says signed out or throws), and it is a third place that works out the post-sign-in destination.

**What dropping it looks like:**

```
Proxy becomes next-intl's middleware only:

  export default createMiddleware(routing);
  export const config = { matcher: ... };

and the sign-in page does the check with what the app already has, inside `<Suspense>`:

  async function GuestOnly({ searchParams, children }) {
    if (await getCurrentUser()) redirect({ href: <next or ?settings=account&error>, locale });
    return children;
  }

(this is what the unused `redirect` export of i18n/navigation.ts is for). What it costs: the page's shell is static, so the redirect happens after the shell has streamed (a client-side redirect with a brief fallback) instead of an HTTP 307 before any HTML, and the page reads `searchParams` on the server. If the 307 matters, keep the proxy and take the two smaller proxy findings instead.
```

**Net lines removed:** about 30 · **Size:** M

**Changes behaviour:** Yes: a signed-in visitor opening `/sign-in` directly is redirected by the page after its shell loads, not by a 307 from the proxy. Destination stays the same.

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/next/dist/docs/app/guides/authentication-with-cache-components.md`; `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md`; https://next-intl.dev/docs/routing/navigation#redirect

**Verifier:** The description of the code is accurate: guestOnlyPages has one entry, and the guest-only branch plus signedInPath, browserOrigin and isSignedIn make up most of proxy.ts; isSignedIn does fetch NEXT_PUBLIC_ORIGIN/api/auth/get-session; the destination is also computed in api/signed-in/route.ts and sign-in-form.tsx. No ADR or research doc records the proxy redirect as a decision. It is filed as Worth reconsidering and states the behaviour change (page-level redirect after the static shell instead of a 307), so it is a fair judgement item, not a defect claim.

**Corrections from verification:** Details to fix: (1) the self-fetch only runs when a session cookie is present on a guest-only page, so its cost is narrow; (2) 'silently says signed out or throws' with the tunnel down is not verified (an offline ngrok domain most likely answers non-2xx, giving signed out); (3) the proxy also covers client-side navigation to the intercepted modal route @modal/(.)sign-in, which the page-level sketch does not unless that route gets the same check; (4) the page would have to read searchParams (next, error) on the server inside the Suspense. If lib-next-1 is taken, the proxy shrinks by about 18 lines anyway, so the remaining saving here is nearer 15-20 lines than 30.

<sub>Reported by: app-shell-6</sub>

---

### W4. nuqs is installed for one query param, and two of its three writes bypass it

> The sketch in this finding has a bug (see corrections): pass `null`, not `history.state`, to `replaceState`. Decide after concept rework 4.

**Where:** `src/components/settings/settings-dialog.tsx:9`; `src/components/settings/settings-dialog.tsx:21-22`; `src/components/settings/settings-dialog.tsx:31-39`; `src/components/settings/settings-dialog.tsx:47`; `src/components/settings/settings-dialog.tsx:60-66`; `src/app/[locale]/layout.tsx:8`; `src/app/[locale]/layout.tsx:60`; `package.json:44`

**What's wrong:** nuqs (plus NuqsAdapter around the whole app) is used only for `?settings=`. Opening uses raw pushState because the setter is a hook needing Suspense; tab changes use raw replaceState because nuqs' Next adapter writes `null` as history state (node_modules/nuqs/dist/impl.app-DV95crWs.js:62) and would drop `openedSettings`. Only the read and the non-Back close go through nuqs. So the file mixes two ways to write the URL, and each raw write carries a comment explaining why nuqs can't be used.

**What dropping it looks like:**

```
Read with Next's own hook and write with the History API everywhere (Next syncs pushState/replaceState with useSearchParams):

const param = useSearchParams().get("settings");
const tab = settingsTabs.find((t) => t === param) ?? null;
const urlWith = (tab: SettingsTab | null) => {
  const url = new URL(window.location.href);
  if (tab) url.searchParams.set("settings", tab); else url.searchParams.delete("settings");
  return url;
};
// close without Back: history.replaceState(history.state, "", urlWith(null))

Then remove nuqs from package.json and NuqsAdapter from the layout. Cost of dropping: if more URL state arrives later (filters, pagination), nuqs' typed parsers and batching would be worth adding back.
```

**Net lines removed:** about 3 · **Size:** S

**Changes behaviour:** No

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/next/dist/docs/app/getting-started/linking-and-navigating.md`; https://nuqs.dev/docs/options; `node_modules/nuqs/dist/impl.app-DV95crWs.js:52-66`; https://nuqs.dev/docs/adapters; https://nuqs.dev/docs/options#history

**Verifier:** Facts hold: nuqs is imported only in settings-dialog.tsx:9 and layout.tsx:8; opening uses raw pushState (:38) and tab change raw replaceState (:65) because the Next app adapter writes state null (node_modules/nuqs/dist/impl.app-DV95crWs.js:61: updateMethod.call(history, null, ...)); only the read (:47) and setTab(null) (:60) use nuqs. No ADR or research doc records nuqs as a decision (only README.md:15). As a 'Worth reconsidering' item it is fair. But the sketch as written is broken, see corrections.

**Corrections from verification:** BUG IN THE SKETCH: `history.replaceState(history.state, "", urlWith(null))` would change the address but leave the dialog open. history.state carries Next's `__NA: true`, and Next's patched replaceState returns early for such data without syncing useSearchParams (node_modules/next/dist/client/components/app-router.js:302-306). Pass `null` (as lib-nuqs-2's sketch does) or a fresh object such as `{}`; Next re-adds its own keys (copyNextJsInternalHistoryState, :128-140). Line numbers: NuqsAdapter is layout.tsx:61 (60 is <Consent>), nuqs is package.json:46 (44 is next); README.md:15 also needs the line removed. Net is about 0 to -3 code lines plus one dependency. Same finding as lib-nuqs-2; merge them.

<sub>Reported by: settings-ui-8, lib-nuqs-2</sub>

---

### W5. Hand-rolled Google Analytics shutdown in place of c15t's default reload on withdrawal

**Where:** `c15t.config.ts:4`; `c15t.config.ts:17-29`

**What's wrong:** The config turns off c15t's reload after a withdrawal and replaces it with an `onPermissionsChanged` callback that sets Google's `ga-disable-<id>` flag, plus a warning comment that any script added later "needs the reload back". The default (reload, new page never loads gtag) is what the research doc tested in section 7 and needs no code; the custom path is a standing rule every future script has to satisfy.

**What dropping it looks like:**

```
 export default defineConsentConfig({
   backendURL: "/api/c15t",
   scripts: [gtag({ id: process.env.NEXT_PUBLIC_GA_ID, category: "measurement", loadMode: "after-consent" })],
   clearOnRevocation: { measurement: { cookies: ["_ga", "_ga_*"] } },
-  options: {
-    reloadOnConsentRevoked: false,
-    callbacks: { onPermissionsChanged: ({ snapshot }) => { Object.assign(window, { [`ga-disable-${gaId}`]: ... }) } },
-  },
 });
```

**Net lines removed:** about 13 · **Size:** S

**Changes behaviour:** Yes. Turning Measurement off in the Privacy tab (or Reject after an earlier Accept) reloads the page once the save settles. The settings dialog should reopen on the same tab because `?settings=privacy` is in the URL, but the visitor sees a page load. Cost of keeping today's code: 13 lines and the rule that every gated script must be able to stop itself.

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/@c15t/nextjs/docs/frameworks/next/components/consent-root.md ("Reload after revocation")`; `node_modules/@c15t/nextjs/docs/frameworks/next/callbacks.md ("Before a revocation reload")`; `node_modules/@c15t/nextjs/docs/integrations/google-tag.md ("When the visitor withdraws the category, c15t reloads the page and the new page does not load gtag/js")`

**Verifier:** c15t.config.ts:4 and :17-29 are as described (13 lines). node_modules/c15t/docs/frameworks/next/components/consent-root.md:117-127 documents the default reload after an accept, reject or save turns off a granted category, and says to set reloadOnConsentRevoked: false only when every gated vendor stops itself. google-tag.md:291-294 says the default reload means the new page does not load gtag/js. Research doc :128 tested the reload path. No ADR records the no-reload decision, so the group "Worth reconsidering" with a stated behaviour change is right.

**Corrections from verification:** Cost of dropping it is understated: besides the visible page load, it is the page load the code comment says was avoided on purpose, and it also fires when a visitor rejects in the banner after an earlier accept. The claim that the settings dialog reopens on the Privacy tab after the reload follows from `?settings=privacy` being in the URL (settings-dialog.tsx:30-47) but was not run in a browser. `const gaId` on line 4 must stay or be inlined into gtag({ id }); the estimate of 13 already assumes that.

<sub>Reported by: lib-c15t-4</sub>

---

### W6. The Functionality consent category has nothing behind it

**Where:** `src/components/consent/consent.tsx:39-40`; `src/components/settings/privacy-settings.tsx:19`; `src/i18n/messages/en.json:226-229`; `src/i18n/messages/pl.json:226-229`; `src/i18n/messages/en.json:90`; `src/i18n/messages/pl.json:90`

**What's wrong:** Nothing in `src/` reads the `functionality` permission (no `useConsent("functionality")`, no gated script or storage); the comment's example, a hint for how the visitor last signed in, does not exist. The switch and the banner's "remember your preferences" wording offer a choice that changes nothing, and `consentCategories` is set only to add it, since c15t already discovers `measurement` from the gtag script and always includes `necessary`.

**What dropping it looks like:**

```
consent.tsx: drop the `consentCategories` option and its comment (c15t derives Necessary + Measurement from the registered scripts).
privacy-settings.tsx: `const categories = ["necessary", "measurement"] as const;`
en.json / pl.json: drop `PrivacySettings.functionality`, and the "remember your preferences" clause from `Consent.description`.
Add the category back together with the first feature that reads it.
```

**Net lines removed:** about 10 · **Size:** S

**Changes behaviour:** Yes. The Functionality switch disappears from the Privacy tab and the banner text loses its preferences clause. Existing records that include a functionality choice stay valid. If a functionality-gated feature is planned soon, keep it as is.

**Confidence:** medium (confirmed by the verifier)

**Docs:** `node_modules/@c15t/nextjs/docs/concepts/consent-categories.md ("c15t discovers categories from registered scripts..."; "Discovered categories are added to consentCategories, when supplied")`; https://c15t.com/docs/concepts/consent-categories

**Verifier:** grep over src finds `functionality` only at consent.tsx:39-40 and privacy-settings.tsx:19 plus the message files; nothing reads the permission, no ConsentGate or script is gated on it, and no last-sign-in-method hint exists (grep for lastUsed / lastLoginMethod finds nothing). en.json:226-229 and pl.json:226-229 hold the switch texts, en.json:90 and pl.json:90 the "remember your preferences" clause. node_modules/c15t/docs/concepts/consent-categories.md:22-30 and :60-63 confirm c15t discovers measurement from the registered gtag script and always includes Necessary, so consentCategories is only needed for Functionality. Behaviour change is stated, and the group is right.

**Corrections from verification:** The comment at consent.tsx:39 reads as a planned feature (the sign-in hint), so this is a product call, as the finding says. Net is about 10 lines (2 in consent.tsx, 4 in each message file); the description edits are in-line changes. Not checked in a browser that the displayed set is exactly Necessary + Measurement once consentCategories is removed; the docs example says so.

**Corrections on the same finding from another reviewer (`dead-code-4`):** Better filed under "Worth reconsidering" than "Dead code": the comment at consent.tsx:39 shows the category was registered on purpose ahead of a feature, so this is a recorded intent that was never used, not a leftover. One more text depends on it: the banner description `Consent.description` (src/i18n/messages/en.json:90, "...if you allow it, to remember your preferences and see how the site is used", and its pl.json twin) promises the functionality purpose and would need rewording if the category goes, so the change touches visitor-facing wording as well as the switch. Net lines about 10 is right (1 comment + 1 option line, 4 message lines per language, list edit).

<sub>Reported by: lib-c15t-5, dead-code-4</sub>

---

### W7. drawer.tsx carries four swipe directions, snap points, non-modal mode and a hideSwipeHandle option that the app never uses

> The Toast part of the sibling finding was dropped: making the pill the only look contradicts AGENTS.md "Project looks".

**Where:** `src/components/ui/drawer.tsx:7`; `src/components/ui/drawer.tsx:26`; `src/components/ui/drawer.tsx:104`; `src/components/ui/drawer.tsx:122`; `src/components/ui/drawer.tsx:130`; `src/components/responsive-dialog.tsx:54`

**What's wrong:** The only consumer is ResponsiveDialog, which always renders a modal bottom drawer with the handle and no snap points. The wrapper's own React context (hasSnapPoints, modal, hideSwipeHandle, swipeDirection), the swipe-axis branches and about half of the class strings exist for left, right and up drawers and snap points. The file was checked against the Drawer docs and uses only documented attributes and variables, so this is shadcn's stock generality, not a mistake.

**What dropping it looks like:**

```
Drop DrawerContext and useDrawer, hard-code the bottom modal drawer, and delete the up/left/right, swipe-axis=x and snap-point classes. The Popup already gets data-swipe-direction from Base UI.
```

**Net lines removed:** about 45 · **Size:** M

**Changes behaviour:** No for today's UI. A side drawer, snap points or a non-modal drawer would have to be added back.

**Confidence:** medium (confirmed by the verifier)

**Docs:** https://base-ui.com/react/components/drawer.md; `node_modules/@base-ui/react/docs/react/components/drawer.md (Popup data attributes, line 5419)`

**Verifier:** drawer.tsx:7-52 defines DrawerContext/useDrawer and the hasSnapPoints/modal/hideSwipeHandle/swipeDirection options; lines 104-106, 110-127 and 130-152 branch on them. The only importer is responsive-dialog.tsx, whose <Drawer {...root}> (line 54) passes only open, onOpenChange and onOpenChangeComplete, so it is always a modal bottom drawer with a handle and no snap points. Base UI's drawer.md lists data-swipe-direction on the Popup (line 5424). Filed correctly as "Worth reconsidering" with the cost stated, and about 45 lines is a fair estimate.

**Corrections from verification:** The Viewport's data-swipe-direction and data-modal (drawer.tsx:120-121) and the Popup's data-swipe-axis (126) are set by this wrapper, not Base UI, so a hard-coded bottom drawer must fold those selectors into plain classes too. Much of the removed text sits inside long class strings, so the line count drops less than the character count. Without the context the file has no hook and can drop "use client". Same change as the drawer part of ui-lib-5; merge.

**Corrections on the same finding from another reviewer (`ui-lib-5`):** Wrong group: this is stock shadcn generality kept on purpose by AGENTS.md step 5, and the finding says so itself; it belongs in "Worth reconsidering" and duplicates lib-base-ui-7. Drop the Toast part: AGENTS.md "Project looks" says a project look goes in as a variant beside shadcn's "so the defaults stay untouched", so making pill the only look contradicts a recorded rule (and saves about 5 lines). Estimate is nearer 60 than 80: drawer about 45 (most of the removed text is inside long class strings, which does not remove lines), dialog about 14.

<sub>Reported by: lib-base-ui-7, ui-lib-5</sub>

---

### W8. sessionLocation re-does what @vercel/functions' geolocation() does, for a reason that no longer holds

> Moved here from Built-in replacements by the verifier: `geolocation()` throws on a malformed city header, where the hand-written version returns null on purpose. Only the code comment is certainly out of date.

**Where:** `src/server/auth/session-location.ts:4-26`

**What's wrong:** The file reads and percent-decodes Vercel's headers by hand because geolocation()'s 'docs don't say it decodes the city'. The installed 4.0.3 does decode it (node_modules/@vercel/functions/headers.js:49-52, 73-74), and the package is already a dependency (src/server/db/index.ts:1).

**What dropping it looks like:**

```
import { geolocation } from "@vercel/functions";

export function sessionLocation(headers: Headers | undefined): SessionLocation {
  const { city = null, country = null } = headers ? geolocation({ headers } as Request) : {};
  return { city, country };
}

Costs: geolocation is typed for a Request, so the hook's bare Headers needs the cast; it doesn't check the country is two letters; and its decodeURIComponent isn't caught, so a malformed city header would throw during sign-in. Vercel sets these headers itself, so that can only happen off Vercel. Only worth it if those two guards are judged unnecessary; otherwise just correct the comment.
```

**Net lines removed:** about 12 · **Size:** S

**Changes behaviour:** Yes, off Vercel only: a malformed x-vercel-ip-city would fail the sign-in instead of giving an unknown city, and a country header that isn't two letters would be stored as sent.

**Confidence:** low (confirmed by the verifier)

**Docs:** `node_modules/@vercel/functions/headers.js:49-52,71-86`; `node_modules/@vercel/functions/headers.d.ts:98-125`; https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package.md

**Verifier:** Facts hold: @vercel/functions 4.0.3 is installed and used (src/server/db/index.ts:1), and geolocation() decodes the city (headers.js getHeaderWithDecode, geolocation). The stated costs are also real: decodeURIComponent is uncaught, the country is returned as sent (no upper-casing, no two-letter check), and it wants an object with `.headers`, hence the cast. The finding states these behaviour changes and rates itself low.

**Corrections from verification:** It also drops the `.toUpperCase()` on the country. As a swap it trades two guards and adds a cast for about 12 lines, so it belongs under 'Worth reconsidering' at most; the certain part is only the comment at session-location.ts:16, which is literally about the docs and could say the source does decode but throws on a malformed value.

**Corrections on the same finding from another reviewer (`lib-misc-4`):** The replacement is not behaviour-neutral, as the finding says: getHeaderWithDecode calls decodeURIComponent with no try/catch, so a malformed city header would throw inside the session.create hook and fail the sign-in, where `decoded` (lines 5-12, whose doc comment names 'malformed') returns null on purpose; lowercase country codes are dropped instead of uppercased. The sketch also does not type-check as written: geolocation is declared `geolocation(request: Request)` (headers.d.ts:125), so `geolocation({ headers })` needs a cast or a Request. The safe version of this finding is the one-line comment fix (Docs drift): say the headers are read by hand to tolerate malformed values.

<sub>Reported by: auth-account-6, lib-misc-4</sub>

---

### W9. ADR 0004 consequence: every avatar change clears the photo folder

**The decision:** docs/adr/0004-store-photos-in-vercel-blob-for-now.md records that each avatar change lists the account's folder and deletes all but the current photo.

**Reasoning:** The sweep was meant to catch leftovers, but it is what makes overlapping saves delete the winning photo, and it spends an advanced Blob operation per change on a plan capped at 2k a month. Deleting the replaced file is the smaller concept. See the third rework.

**Cost of dropping it:** A failed cleanup or a lost overlap leaves an orphan file until the account is deleted; the ADR bullet needs editing.

<sub>Reported by: architect</sub>

### W10. The repository is both the template and Cathoclesia

**The decision:** package.json, README and the compose project are named `nextjs-template` and keep the example `posts` table, demo buttons, create-next-app home page and "Acme Inc." header, while GLOSSARY.md, the ADRs and the Blob store name describe Cathoclesia.

**Reasoning:** Several findings (posts table, demo components, README drift, sidebar and chart tokens, unused shadcn parts) cannot be settled until this is decided: scaffolding is worth keeping in a template and is dead code in a product. One line in the README stating which it is would resolve them as a group.

**Cost of dropping it:** If it is the product: delete the scaffolding and write a DROP TABLE migration for `posts`. If it is the template: move the Cathoclesia-specific glossary and ADR wording out, or accept them as the worked example.

<sub>Reported by: architect</sub>

## Refuted and dropped

- **`drizzle.config.ts` loads `.env.local` through `@next/env`, which Bun already did.** Bun does not pass `.env.local` to a package script's child process, so removing `loadEnvConfig` alone would break `drizzle-kit`. C3 is the version that holds.
- **Glossary says to avoid "New email" but a prop and a label use it.** The Avoid entry is about naming the pending email address; the cited uses are a different thing.
- **account-deletion research does not record what was built.** It does, in its opening paragraph.

## Top 10

The changes that remove the most risk or code for the least effort, in the order to do them. Concept reworks are kept out; if you plan to take K1, do it in place of items 1 and 3.

1. **B1** Send limit in `emailUserCode`, and delete the two wrappers around it. Closes the only way past "session + inbox code". Small, about 14 lines out.
2. **B2** Close `name` and `lastName` over `/api/auth/update-user` and sign-up (with `.nullable()` on the validator). Small.
3. **B3** End the old session in `signInAgain`. Three lines.
4. **B4** Replace `world_none` so the Privacy switches work outside Europe and the US privacy states. Two lines, but it changes behaviour for those visitors.
5. **B5** Answer `spellingTaken` when the pending mailbox was taken before the second code. Two lines.
6. **B6** One way to call a Server Action from a component, so a rejected call shows the toast instead of freezing the field.
7. **B10** One-line guard in `nextPath` against a `//` result.
8. **D1** Delete the unused shadcn parts and `textarea.tsx`. About 380 lines, no behaviour change, your call under AGENTS.md step 5.
9. **R1** Drop `browserOrigin()` from the proxy. About 18 lines, no behaviour change.
10. **One batch of small removals with no behaviour change:** R2 `applySetCookies`, R3 `db.$count`, R4 `useHydrated`, U1 `localeOrDefault`, S1 `parseChange`, S2 `SiteHeader` prop, S4 `dark: colors`, D4 `usernameClient`, D5 `redirect` export, X1 `field.tsx` without `useMemo` and the directive, C1 the missing `"use client"`. About 70 lines together.

Then the docs: O1 to O4 first (README and the glossary are what a new reader meets).

## Concept reworks, by overall gain

1. **K1** One way to confirm a settings action with a code. Removes `signInAgain`, the second session, the cookie code, the `notFresh` fallback and the `internalAdapter` cast, and makes B1 and B3 disappear. About 25 to 30 lines of `src`, medium risk, three steps.
2. **K2** One allow-list for what the browser may send to Better Auth's HTTP endpoints. About even in lines; new fields are closed by default.
3. **K3** Delete the replaced photo, sweep the folder only on account deletion. Fixes B7, adds a few lines, needs ADR 0004 edited.
4. **K4** Keep "did we open settings" in memory. Low confidence as written; needs the `popstate` reset.

One decision settles several findings at once: **W10**, whether this repo is the template or Cathoclesia. D2, D3, O1 and part of D1 follow from the answer.
