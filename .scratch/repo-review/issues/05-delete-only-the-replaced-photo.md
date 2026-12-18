# Delete only the photo an avatar change replaced

Status: resolved

Report: K3, B7, W9. Spec: `../spec.md`, "Photos".

## Problem

Every **avatar** change lists the account's folder in Vercel Blob and deletes everything but the **photo** that save stored. Two overlapping saves can delete the photo the account ends up with.

## Change

`src/server/auth/avatar-photos.ts`:

- New `deletePhoto(userId, url)`: deletes `url` when it sits in this account's folder, never throws. Glyph URLs are relative (`/avatars/glyphs/<seed>.svg`), so compare against the folder, don't parse with `new URL`.
- `deletePhotos(userId)` loses its `keep` parameter and is used only when the account is deleted.

`src/server/auth/actions.ts`: `replaceAvatar` calls `after(deletePhoto(user.id, user.image))` for the avatar it replaced. When saving the user fails in `uploadPhoto`, delete the file just stored, not the session's image.

`src/test/preload.ts`: the mock of `del` iterates its argument, so a single URL string would loop over characters. Call `del([url])` or fix the mock.

`docs/adr/0004-store-photos-in-vercel-blob-for-now.md`, second consequence: an avatar change deletes the replaced photo; files left by a failed save or a lost overlap stay until the account is deleted; no list call per change.

## Done when

- The report's test under B7 (pasted there) passes: an earlier save's cleanup leaves a later save's photo in place.
- A test shows picking a **glyph** after a photo deletes that photo, and deleting the account empties the folder.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in 9487c50.
