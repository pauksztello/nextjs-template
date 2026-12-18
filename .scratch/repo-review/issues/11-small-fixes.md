# Small fixes with no visible change

Status: resolved
Blocked by: 03

Each item's sketch and the verifier's corrections are under its id in `../report.md`. Where the corrections disagree with the sketch, the corrections win. Blocked by 03 only because several items touch `actions.ts` and `email-change.ts`.

## Fixes that change an answer in a failure case

- **B5** `confirmEmailChange`: check `mailboxTaken(pendingEmail, current.user.id)` before `changeEmailEmailOTP` and answer `spellingTaken`, instead of throwing the unique-index error. The report's test is pasted under B5.
- **B10** `src/lib/next-path.ts`: a result starting with `//` becomes `/`. Test pasted under B10.
- **B11** `src/components/language-switcher.tsx`: set `event.currentTarget.search = window.location.search` in the existing `onClick`, so the header switch keeps `?next=` and `?error=`.

## Built-ins

- **R1** `src/proxy.ts`: drop `browserOrigin()` and the `trustedOrigins` import; build the redirect from `request.url`.
- **C5** `src/proxy.ts`: build the signed-in destination with `getPathname`, as the other two places do.
- **R2** `src/test/sign-in.ts`, `src/test/google.ts`: `applySetCookies` from `better-auth/cookies` in place of hand-joined cookies.
- **R3** `db.$count` in `username.ts`, `mailbox-taken.ts`, and `sign-in-methods.ts` (after issue 12, if that lands first, apply it to the plain query).
- **R4** `session-row.tsx`: `useHydrated` from `@wrksz/themes/client` in place of `useInBrowser`.
- **U1** `localeOrDefault(value: unknown)` in `mapProfileToUser`.

## Simplifications

- **S1** delete `parseChange`; parse the address inline in the two actions.
- **S2** `SiteHeader` loses its `className` prop; `justify-between` moves into its own classes.
- **S3** `db/index.ts` lets drizzle build the pool (`attachDatabasePool(db.$client)`); `secondary-storage.ts` uses `Redis.fromEnv`. `delete` keeps its wrapper.
- **S5** `src/server/email/index.ts`: print the whole email as text in development from `sendEmail`; delete the two per-email branches.
- **S6** drop the `<Suspense>` around `ConnectError` in the Google row.

## Consistency and leftovers

- **C1** add `"use client"` to `new-code-button.tsx`.
- **C3** `bun add @next/env`. Keep `loadEnvConfig` in `drizzle.config.ts`.
- **C4** `RouteContext<"/avatars/glyphs/[file]">` in the glyph route.
- **D4** remove `usernameClient` from the auth client.
- **D5** remove the unused `redirect` export from `src/i18n/navigation.ts`.
- **W8, comment only** `session-location.ts:16`: say the headers are read by hand to tolerate malformed values; `geolocation()` does decode the city but throws on a malformed one.

## Not in this issue

S4 and R5 are in issue 07. S7 is in issue 09. R6 is in issue 08. S8, S9, X1, X2, C2, R7 and W7 were declined.

## Done when

- The B5 and B10 tests are in `src/test` and pass.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in 1a19662, b98ecfe, 8f96eb6.
