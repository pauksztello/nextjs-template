# Settings dialog: Back closes it after a save too

Status: resolved

Report: B8, K4, R6. Spec: `../spec.md`, "Settings dialog".

## Problem

Closing relies on `history.state.openedSettings`. Any Server Action that calls `refresh()` makes Next rewrite the entry without custom state, so after one save closing no longer goes Back and leaves a duplicate history entry.

## Change

`src/components/settings/settings-dialog.tsx`:

```ts
let openedHere = false;
export function openSettings(tab) {
  openedHere = true;
  window.history.pushState(null, "", urlWith(tab));
}
// close
if (openedHere) {
  openedHere = false;
  window.history.back();
} else setTab(null);
```

- Reset `openedHere = false` on `popstate`. Without it the flag goes stale when the dialog closes by browser Back, and a later close can leave the site (the verifier's reproduction is under K4).
- Tab changes go through nuqs: `onValueChange={(tab) => setTab(tab)}`. Not `onValueChange={setTab}`: Base UI passes event details as a second argument, which nuqs would read as options.
- Remove the hand-written `replaceState` calls and the comments explaining why nuqs couldn't be used.

`src/hooks/use-redirect-error.ts`: read and clear `error` and `error_description` with nuqs's `useQueryStates` (sketch under R6). Never pass `history.state` back into `replaceState`: it carries Next's `__NA` key and Next then skips its router sync.

## Accepted changes

- After a hard reload with settings open, closing replaces the URL and leaves one duplicate entry.
- Back then Forward into the entry `openSettings` pushed, then close, replaces instead of going Back.

## Done when

Checked in a browser, on a desktop width and a phone width:

- Open settings, save the first name, close: one Back from there leaves the page as before settings opened.
- Open settings from a link (`?settings=privacy` hard-loaded), close: the site is not left.
- The verifier's sequence under K4 (hard load, soft link, open, Back, Back, close) stays on the site.
- A redirect with `?error=` shows the message and clears both keys from the address.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in 92d6606.
