# Store photos in Vercel Blob for now

Tigris (ADR 0002) needs a payment method on the account before a bucket can be public, so photos start in a public Vercel Blob store. It's free on the Hobby plan up to 1 GB stored, 10k simple and 2k advanced operations, and 10 GB of transfer a month, and then it stops rather than bills. Only `src/server/auth/avatar-photos.ts` knows the store. Blob has no local emulator, so development uses a separate store, `cathoclesia-photos-dev`, through its read-write token; on Vercel the SDK signs in with the project's OIDC token and `BLOB_STORE_ID`.

## Consequences

- Moving to Tigris means rewriting `avatar-photos.ts`, copying the files, and rewriting the photo URLs saved in `users.image`.
- Each account's photos live under `avatars/<userId>/`. An avatar change deletes the one photo it replaced, and deleting the account clears the folder. A change doesn't clear the folder: two saves at once, from two tabs, could then delete the photo the account ends up with. So a photo left by a failed save, or by the save that lost such a race, stays until the account is deleted. Each is one small WebP, and a change costs no list call, an advanced operation.
- `image` changes only through our Server Actions, which check what they set. Over HTTP, Better Auth's paths that write to a user take only the fields we list, which `image` isn't among, and a hook drops Google's picture on sign-up. So no list of allowed URLs is needed.
