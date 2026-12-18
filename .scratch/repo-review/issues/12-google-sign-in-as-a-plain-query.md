# Read "has Google sign-in" with a plain query

Status: resolved
Blocked by: 03

Report: W2. Spec: `../spec.md`, "Other auth items".

## Problem

`hasGoogleSignIn` is a `use cache` function "so prefetches have it", with a tag dropped through two Better Auth database hooks. The settings dialog also renders `SessionsSettings`, which awaits `io()` and is excluded from every prefetch, so the cached answer can never be in one. What the cache saves is one indexed SELECT per request-time render.

## Change

- `src/server/auth/sign-in-methods.ts`: a plain query, no `cacheTag`, `revalidateTag` or `forgetGoogleSignIn`.
- `src/server/auth/index.ts`: delete `onGoogleAccountChange` and `databaseHooks.account`.
- `src/server/auth/actions.ts`: the disconnect action calls `refresh()` on success, like every other action. Without it the row stops updating.
- `src/test/preload.ts`: delete the `next/cache` mock if nothing else needs it.

## Done when

- In a browser: connecting Google shows the row as connected on return; disconnecting updates the row without a reload.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in 2d25acd.
