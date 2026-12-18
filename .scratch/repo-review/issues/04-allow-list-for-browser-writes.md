# One allow-list for what the browser may write over Better Auth's HTTP endpoints

Status: resolved

Report: K2, B2. Spec: `../spec.md`, "One rule for what the browser may write".

## Problem

`/api/auth/update-user` is open for the language switcher, which sends `{ locale }`, and takes any `name`, `lastName` or `username` unchecked. `/sign-in/email-otp` takes any `name`, `lastName` and `image` for a new account. The trim and 100-character rules live only in the `updateProfile` Server Action.

## Change

In the existing `hooks.before` of `src/server/auth/index.ts`, for requests that carry `ctx.request`:

```ts
const httpBody = {
  "/update-user": ["locale"],
  "/sign-in/email-otp": ["email", "otp", "locale"],
};
```

Any other body key answers 400. Remove the `image` branch of `user.update.before` and shrink its comment to one sentence about the allow-list. `image: null` in `create.before` stays for Google's picture.

Reword the consequence bullets of ADR 0003 and ADR 0004 that name the `user.update.before` image hook. The decisions stand.

## Accepted trade

The image guard no longer covers an HTTP path that Better Auth adds later; the allow-list covers the two listed paths.

## Done when

Tests in `src/test`, over HTTP with a session cookie:

- `/update-user` with `{ name }`, `{ image }`, `{ username }` or `{ locale, name }` answers 400; `{ locale }` answers 200.
- Sign-up with extra fields answers 400 and does not use up the code.
- `auth.api.updateUser({ name, image })` from server code still works.
- The report's PROBE 2 and 2b (pasted under B2) pass.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in 44c1de3.
