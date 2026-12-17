# Store photos in Tigris, through the S3 API

Deferred: photos are in Vercel Blob for now, see `0004-store-photos-in-vercel-blob-for-now.md`.

Uploaded photos live in a public Tigris bucket, served from our own subdomain through a CNAME, and the app talks to it only through the S3 API. Cloudflare R2 is cheaper still, but serving it from our domain needs that domain's DNS on Cloudflare, and ours stays with Porkbun and Vercel. Vercel Blob needs the least setup, but charges for every GB served, uses its own API, and has no local story. Development uses a separate Tigris bucket rather than a local S3 server, so there is one storage code path. See `docs/research/profile-avatars.md`.

## Consequences

- Moving to another S3 provider means changing the endpoint, keys and public base URL, copying the objects, and rewriting the photo URLs stored in `users.image`.
- Each account's photo is kept under `avatars/<userId>/`, only the current one is kept, and the folder is deleted with the account.
