# Profile avatars: generated (DiceBear) and uploaded photos

Researched 2026-12-17 against @dicebear/core 11.2.0 and @dicebear/styles 11.2.0 (npm, not installed), better-auth 1.7.30, next 16.5.3 and sharp 0.35.6 (installed), the vendors' pricing pages as served on that date, and this repo's code. This is research, not a decision record. No code was changed, nothing was installed, and no cloud account or database was touched.

How to read it:

- **Docs** claims link to the vendor's own docs or pricing page, or to Next's docs in `node_modules/next/dist/docs/` (`next-docs/` below).
- **Source** claims cite installed files with line numbers. `ba/` is `node_modules/better-auth/dist/`, `core/` is `node_modules/@better-auth/core/dist/`.
- **Inferred** means reasoned from docs or code, not run. **Not confirmed** means I couldn't settle it from a primary source.
- Prices are list prices on 2026-12-17, in USD.

## Summary

- **DiceBear is now v11** (`@dicebear/core` 11.2.0, released 2026-12-02). Styles moved out of `@dicebear/collection` (frozen at 9.4.3) into **`@dicebear/styles`**: one JSON definition per style, loaded with `import … from "@dicebear/styles/<name>.json"` or lazily with `get(name)` (npm).
- **Licenses (v11, 69 styles):** 50 are CC0, 14 are **CC BY 4.0** (attribution needed), Icons is MIT, and Avataaars, Avataaars Neutral, Bottts and Bottts Neutral are under Pablo Stanley's "free for personal and commercial use" terms. **No v11 style is non-commercial** ([licenses](https://www.dicebear.com/licenses/)). Each definition carries its license in `meta.license`.
- **Don't use `api.dicebear.com` in production.** It is "free for non-commercial use", has no SLA, limits SVG to 50 req/s, and doesn't promise the same URL keeps returning the same avatar ([HTTP API](https://www.dicebear.com/how-to-use/http-api/)).
- **What goes in `users.image`:** store a URL in every case (column is plain `text`, `src/server/db/auth-schema.ts:16`). For a generated avatar, either a URL to our own SVG route (`/avatars/<style>/<seed>.svg`) or a WebP rendered once and stored like an upload. Not a data URI: it would ride along in every session read.
- **Storage:** for ~2 GB of avatars, **Cloudflare R2 is ~$0/month** (10 GB, 1M writes, 10M reads free, egress free), Tigris ~$0.20, Backblaze B2 ~$0–1, S3 ~$0.30–9, **Vercel Blob ~$5.70** (mostly $0.05/GB transfer), Supabase $25 (Pro needed past 1 GB). Only Vercel Blob and UploadThing are proprietary APIs; R2, B2, Tigris, S3 and Supabase speak S3.
- **Upload flow:** for avatars, the simplest safe path is **through a Server Action**: the browser crops and downsizes to well under 1 MB (Next's default Server Action body limit), the server re-encodes with `sharp` (square 512 px WebP, EXIF and GPS dropped by default), puts it in the bucket, saves the URL, and deletes the old file. Presigned direct upload only pays off for files near Vercel's 4.5 MB body limit.
- **Better Auth** has nothing for avatars or uploads. It stores whatever string `updateUser` gets in `image`, and **any signed-in user can set `image` to any string over HTTP** (`POST /api/auth/update-user`, Source). We use no social providers, so nothing else ever sets it.
- **Account deletion** must remove `avatars/<userId>/…`. `user.deleteUser.afterDelete` or `databaseHooks.user.delete.after` is the place (Source).
- **Recommendation:** R2 (S3 API through `aws4fetch` or `@aws-sdk/client-s3`), uploads through a Server Action with `sharp`, and DiceBear rendered on the server and stored as WebP in the same bucket, so `image` is always one of our bucket URLs. Details and open questions at the end.

## 1. What the repo has today

- `users.image` is a nullable `text` column (Source, `src/server/db/auth-schema.ts:16`).
- Sign-in is by emailed code only: `emailOTP` and `username` plugins, no `socialProviders` (Source, `src/server/auth/index.ts:66-104`). So no provider ever fills `image`; it is always null today.
- `AccountAvatar` renders `account.image` through Base UI's `Avatar.Image`, a plain `<img>`, with initials as the fallback (Source, `src/components/auth/account-avatar.tsx:24-43`). `next/image` is not involved, so no `images.remotePatterns` is needed for it.
- The Profile section shows the avatar at `size-12` and says the photo "doesn't save yet" (Source, `src/components/settings/profile-settings.tsx:24`, `57-60`).
- Profile fields save through the `updateProfile` Server Action, which calls `auth.api.updateUser` (Source, `src/server/auth/actions.ts:48-56`). The language switcher posts to `/api/auth/update-user` from the browser (Source, `src/hooks/use-switching-language.ts:8-12`), so that HTTP route must stay open.
- Deletion runs `auth.api.deleteUser` from `deleteAccountWithCode` (Source, `src/server/auth/actions.ts:101-141`), with `user.deleteUser.enabled: true` and no hooks (Source, `src/server/auth/index.ts:51`).
- `sharp` 0.35.6 is installed as Next's optional dependency (Source, `node_modules/next/package.json:122`), allowed to run install scripts by `trustedDependencies` in `package.json`.
- `ui/` already has `dropdown-menu`, `dialog`, `drawer` and `avatar`, enough for the pencil menu and a picker dialog.

## 2. DiceBear

### Versions and packages (npm, 2026-12-17)

| Package                | Latest              | Notes                                                                                 |
| ---------------------- | ------------------- | ------------------------------------------------------------------------------------- |
| `@dicebear/core`       | 11.2.0 (2026-12-02) | MIT, 19 kB unpacked. Node 22+ or any modern browser. `v10-lts` 10.7.0, `v9-lts` 9.4.3 |
| `@dicebear/styles`     | 11.2.0              | All style definitions as JSON, 10.5 MB unpacked, `SEE LICENSE IN LICENSE.md`          |
| `@dicebear/collection` | 9.4.3               | The v9 packaging. Not used by v11                                                     |

From `npm view @dicebear/core@11.2.0 readme` and `npm view @dicebear/styles readme`.

### How generation works (Docs, [JS integration](https://www.dicebear.com/integrations/javascript/), npm readme)

```ts
import { Avatar, Style } from "@dicebear/core";
import definition from "@dicebear/styles/lorelei.json" with { type: "json" };

const style = new Style(definition); // build once, reuse
const svg = new Avatar(style, { seed: "John", size: 128 }).toString();
// also .toDataUri(), .toJSON() → { svg, options }
```

- Output is deterministic for a given **style + seed + options**, and identical across DiceBear's JS, PHP, Python and Rust cores (readme).
- Core options: `seed`, `size`, `flip`, `rotate`, `scale`, `borderRadius`, `translateX`/`translateY`, `backgroundColor`, `backgroundColorFill`, `title`, `idRandomization`, `fontFamily`, `fontWeight`. Styles add their own (hair, eyes…); `OptionsDescriptor` lists them for a UI.
- SVG is `aria-hidden="true"` by default; `title` makes it `role="img"`.
- PNG/JPEG needs DiceBear's separate converter, or `sharp`, which reads SVG input (Source, `node_modules/sharp/README.md:74-77` composites an SVG buffer).

### Bundle size (Docs + jsDelivr file listing)

- `@dicebear/core` is ~30 kB gzipped; about half is schema validation. `@dicebear/core/lite` is ~14 kB but skips the validation that "keeps unsafe content such as scripts… out of the SVG". Fine only for definitions we ship ourselves (readme).
- The cost is the **style JSON**, per style, raw: thumbs 15 kB, shapes 22 kB, glass 16 kB, initials 4 kB, bottts 141 kB, lorelei 178 kB, avataaars 178 kB, notionists 297 kB, open-peeps 300 kB, adventurer 375 kB, gaze-3d 470 kB ([jsDelivr listing](https://cdn.jsdelivr.net/npm/@dicebear/styles@11.2.0/src/)). Gzip will shrink them a lot (Inferred; not measured).
- `get(name)` puts each definition in its own chunk; importing a few named JSON files only bundles those (readme). v9's "import everything from `@dicebear/collection`" problem doesn't exist in v11 as long as nobody imports every style.

### Client or server rendering

- **Client:** the picker renders a grid instantly and shuffles without round trips. Cost: core + one or two style JSONs in a lazily loaded chunk, only when the dialog opens (Inferred).
- **Server:** zero client JS; the grid is `<img src="/avatars/lorelei/<seed>.svg">` tiles, each a request to our route (cacheable, `immutable`). Shuffling needs new seeds only, which the client can make itself (`crypto.randomUUID()`).
- Either way, the **saved** avatar should be rendered on the server from the chosen style and seed, never accepted as SVG from the browser.

### Licenses (Docs, [dicebear.com/licenses](https://www.dicebear.com/licenses/))

Code is MIT; each artist picks the style's license. The page calls its summaries "orientation, not legal advice".

- **CC0 1.0 (no conditions), 50 styles:** Bears, Blobs, Cameo, Cats, Clay, Constellation, Critters, Cutouts, Disco, Dogs, Gaze, Gaze 3D, Glass, Identicon, Initial Face, Initials, Jonna, Jonna Kids, Landscape, Line Face, Loops, Marbles, Moods, Patchwork, Pixel Art, Pixel Art Neutral, Pixelbot, Planets, Rings, Shadows, Shape Face, Shape Grid, Shapes, Skyline, Slice, Sprouts, Squircles, Stack, Stripes, Thumbs, Triangles, Voxel Art, Voxel Bot, Waves, Weave, Lorelei, Lorelei Neutral, Notionists, Notionists Neutral, Open Peeps.
- **CC BY 4.0 (commercial use allowed; credit the creator, link the license, say it was changed), 14 styles:** Adventurer, Adventurer Neutral (Lisa Wischofsky), Big Ears, Big Ears Neutral (The Visual Team), Big Smile (Ashley Seo), Croodles, Croodles Neutral (vijay verma), Dylan (Natalia Spivak), Fun Emoji (Davis Uche), Glyphs (Matt Houser), Micah (Micah Lanier), Miniavs (Webpixels), Personas (Draftbit), Toon Head (Johan Melin). Terms per the [CC BY 4.0 deed](https://creativecommons.org/licenses/by/4.0/).
- **MIT, 1 style:** Icons (Bootstrap Icons); keep the copyright notice.
- **Artist's own terms, "free for personal and commercial use", 4 styles:** Avataaars, Avataaars Neutral, Bottts, Bottts Neutral (Pablo Stanley).
- Each definition states its license in JSON, e.g. `adventurer.json` → `meta.license.name: "CC BY 4.0"`, plus `meta.creator` and `meta.source` ([adventurer.json](https://cdn.jsdelivr.net/npm/@dicebear/styles@11.2.0/src/adventurer.json)). An attribution line in the picker can be built from these fields.
- Older majors had some non-commercial styles; v11's list has none (Not confirmed against v9's list, which I didn't re-check).

### The hosted HTTP API (Docs, [HTTP API](https://www.dicebear.com/how-to-use/http-api/))

- URL: `https://api.dicebear.com/11.x/<style>/svg?seed=…` (also `png`, `jpg`, `webp`, `avif`, `json`). `5.x`–`8.x` stop working after 2028-04-30.
- Limits: 50 req/s for SVG, 10 req/s for raster, then 429; "may change at any time without notice". Whether per IP isn't stated.
- "Free for non-commercial use"; for commercial use, higher limits or control, self-host or use a library. No SLA, and the same URL may not keep returning the same image.
- Also a privacy point: every viewer's browser would contact a third party, which our consent setup would have to cover (Inferred).
- **Verdict:** fine for prototyping, not for production. The library does the same work locally.

### What to store in `users.image`

| Option                                                                             | Pros                                                                            | Cons                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Data URI** (`toDataUri()`)                                                    | No route, no storage                                                            | Several kB to tens of kB in a `text` column, copied into every session read from Redis and into every page that gets `Account` (Inferred). Some styles' SVGs are large                                                                                                                                                            |
| **B. URL to our route**, e.g. `/avatars/lorelei/<seed>.svg`                        | Tiny value; CDN-cacheable with `immutable`; works in `<img>`                    | Output can change when DiceBear changes the style (Docs above), so pin the major in the path (`/avatars/11/lorelei/…`) or accept drift. SVG from our own origin: safe only because we generate it from our own definitions; add `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'` on that route (Inferred) |
| **C. `avatarStyle` + `avatarSeed` columns**, `image` null                          | Normalized; easy to re-render at any size                                       | Two schema changes through `additionalFields`; every renderer must know DiceBear; `AccountAvatar` changes                                                                                                                                                                                                                         |
| **D. Render once to WebP with `sharp`, store in the bucket**, `image` = bucket URL | One delivery path for both kinds; frozen forever; no SVG served from our origin | Needs storage from day one; one write per pick                                                                                                                                                                                                                                                                                    |

- `next/image` with an SVG: Next recommends `unoptimized`, applied automatically when `src` ends in `.svg`, rather than `dangerouslyAllowSVG`, and warns "You must not serve untrusted SVGs from your own domain" (Docs, `next-docs/app/api-reference/components/image.md:932-960`). Our `<img>`-based `AccountAvatar` sidesteps this.
- Whichever option, keep style and seed **validated on the server** (style in an allowlist, seed a short string) so `image` stays a URL we produced (section 5).

### Picker UI (Inferred from common practice; no primary source)

A dialog with a style selector (a few styles, tabs or a select), a grid of 8–12 tiles each with a random seed, a "Shuffle" button that draws new seeds, and a Save button. Seeding the first tile from the user's handle gives a stable default. Show the style's credit line under the grid for CC BY styles.

## 3. Storage options

### Pricing and features (vendors' pages, 2026-12-17)

| Provider                                                             | Storage /GB-mo                                                         | Writes                            | Reads                                             | Egress                                                                       | Free tier /mo                                                                  | S3 API                                                                                                            | Presigned / client upload                                                                                                       |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| [Vercel Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing) | $0.023 (iad1)                                                          | "advanced" $5.00/M                | "simple" $0.40/M, cache misses only; deletes free | $0.05/GB Blob Data Transfer + $0.06/GB Fast Origin Transfer on misses (iad1) | Hobby: 1 GB, 10k simple, 2k advanced, 10 GB transfer, then blocked             | No, `@vercel/blob` SDK                                                                                            | Yes: `upload()` + `handleUpload` token route                                                                                    |
| [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/)       | $0.0185 ($0.015 for subscriptions before 2027-01-01, until 2027-03-15) | Class A $4.50/M                   | Class B $0.36/M; delete free                      | **Free**                                                                     | 10 GB, 1M A, 10M B                                                             | Yes                                                                                                               | Presigned GET/PUT/DELETE, up to 7 days; no presigned POST ([docs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)) |
| AWS S3 Standard, us-east-1                                           | $0.023                                                                 | $0.005/1k                         | $0.0004/1k                                        | $0.09/GB; first 100 GB/mo free across AWS                                    | New accounts: up to $200 credits                                               | Native                                                                                                            | Presigned PUT and POST                                                                                                          |
| [Backblaze B2](https://www.backblaze.com/cloud-storage/pricing)      | $6.95/TB (~$0.007)                                                     | free (A)                          | free (B/C, pay-as-you-go)                         | free up to 3× stored, then $0.01/GB; free to Cloudflare, Fastly, bunny.net…  | 10 GB                                                                          | Yes                                                                                                               | Presigned (S3) (Not confirmed on that page)                                                                                     |
| [Tigris](https://www.tigrisdata.com/pricing/)                        | $0.02                                                                  | $5/M                              | $0.50/M; delete free                              | **Free**                                                                     | 5 GB, 10k A, 100k other                                                        | Yes                                                                                                               | Presigned (S3) (Not confirmed on that page)                                                                                     |
| [UploadThing](https://uploadthing.com/pricing)                       | plans: $0 for 2 GB, $10 for 100 GB, $25 for 250 GB + $0.08/GB          | "unlimited uploads and downloads" | —                                                 | not charged per the page                                                     | 2 GB shared across apps                                                        | No, own SDK; files at `https://<APP_ID>.ufs.sh/f/<key>` ([docs](https://docs.uploadthing.com/working-with-files)) | Yes, its own file router                                                                                                        |
| [Supabase Storage](https://supabase.com/pricing)                     | $0.0213 over quota                                                     | —                                 | —                                                 | $0.09/GB uncached, $0.03/GB cached over 250 GB each                          | Free: 1 GB, 5 GB egress, project pauses after 1 week idle. Pro: $25/mo, 100 GB | Yes, mostly ([compat](https://supabase.com/docs/guides/storage/s3/compatibility))                                 | Presigned SigV4 (S3 connection must be enabled)                                                                                 |

- **AWS figures are Not confirmed** from aws.amazon.com: the [S3 pricing page](https://aws.amazon.com/s3/pricing/) loads its tables by script, and only the $0.0004/1k GET rate, the 100 GB free egress and the $200 credits came through. The rest are AWS's long-standing us-east-1 list prices as repeated by third-party guides.
- **Vercel Marketplace** lists AWS S3 and Tigris as storage integrations (env vars provisioned for you); R2, B2 and UploadThing weren't listed ([marketplace](https://vercel.com/marketplace?category=storage), page partly truncated). Supabase is listed but described as Postgres.
- **Public URLs and CDN:**
  - R2: `r2.dev` URLs are "rate-limited and should only be used for development"; production needs a custom domain on Cloudflare in the same account, which also brings Cloudflare's cache ([public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/)). Presigned URLs work only on the S3 endpoint, not a custom domain (presigned docs).
  - Vercel Blob: public blobs are served by Vercel's CDN; cache hits are free of simple ops.
  - B2: free egress to Cloudflare makes B2 + Cloudflare in front a common pair (Docs).
  - S3: public bucket or CloudFront (not priced here).
- **Lock-in:** S3-compatible providers are interchangeable at the SDK level: change endpoint, keys and public base URL, copy the objects (`rclone`), and rewrite stored URLs. Storing the **object key** rather than the full URL, or one env var for the public base, makes a move a config change (Inferred). Vercel Blob and UploadThing need code changes to leave.

### Monthly estimate: 10k users, 200 KB each (2 GB), 10k uploads, 500k avatar views (100 GB), 90% CDN hit

| Provider                | Estimate                                                   | Working                                                                              |
| ----------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Cloudflare R2           | **$0**                                                     | All within free tier; egress free                                                    |
| Tigris                  | ~$0.20                                                     | 400k GETs over the 100k free × $0.50/M (no CDN in front assumed)                     |
| Backblaze B2            | ~$0.94, or $0 behind Cloudflare                            | 94 GB over 3 × 2 GB × $0.01                                                          |
| AWS S3                  | ~$0.30 if under the shared 100 GB free egress, else ~$9.30 | $0.05 storage + $0.05 PUT + $0.20 GET + $9 egress                                    |
| Vercel Blob (Pro, iad1) | ~$5.70                                                     | $0.05 storage + $0.05 writes + $0.02 misses + $5.00 transfer + $0.60 origin transfer |
| UploadThing             | $0 at exactly 2 GB, else $10                               | Plan-based                                                                           |
| Supabase                | $25                                                        | Free plan's 1 GB and 5 GB egress are exceeded                                        |

- 200 KB is generous: a 512 px WebP avatar is typically tens of kB (Inferred), which cuts transfer, and Vercel Blob's bill, by ~5×.
- At this scale every option except Supabase is under ~$10. The real differences are portability, a working local story, and which dashboard owns another account.

## 4. Upload flow

### Through the server vs direct to the bucket

- **Server Action body limit:** 1 MB by default; raise with `experimental.serverActions.bodySizeLimit` (bytes or `'3mb'`) (Docs, `next-docs/app/api-reference/config/next-config-js/serverActions.md:67-79`). Still experimental in 16.5 (same file, line 17).
- **Vercel Function body limit:** 4.5 MB by default, 20 MiB in beta on Pro with 4 GB memory; over it, `413 FUNCTION_PAYLOAD_TOO_LARGE` ([limits](https://vercel.com/docs/functions/limitations#request-body-size)).
- **Through a Server Action** (FormData with the file):
  - Pro: one request, the server sees every byte before it's stored, no CORS, no orphaned uploads, no callback.
  - Con: bounded by those limits, so the client should crop and downsize first (Inferred).
- **Presigned PUT, direct to the bucket:**
  - Pro: any size, no function time.
  - Con: three steps (sign, PUT, confirm), bucket CORS, and the file lands **before** validation, so the confirm step must re-read and re-encode it or the bucket holds unvetted bytes. R2 can pin `Content-Type` in the signature but the docs don't cover pinning size (R2 presigned docs); presigned POST, which can cap size, isn't supported on R2.
- **Vercel Blob client upload:** the token route can restrict `allowedContentTypes` and size. But `onUploadCompleted` is a webhook that can't reach localhost without a tunnel (`VERCEL_BLOB_CALLBACK_URL` with ngrok), and it needs a long-lived `BLOB_READ_WRITE_TOKEN` ([client upload](https://vercel.com/docs/vercel-blob/client-upload)).

### Processing

- **Validate on the server, not by trusting `File.type`:**
  - Size cap first.
  - Let `sharp` decode it: a successful decode is the magic-byte check.
  - `sharp`'s `failOn` defaults to `'warning'`, recommended "with untrusted input"; `limitInputPixels` defaults to 268,402,689 (0x3FFF²) and could be lowered; `animated` defaults to `false`, so a GIF yields its first frame ([constructor](https://sharp.pixelplumbing.com/api-constructor/)).
- **Square crop:** `sharp(input, { autoOrient: true }).resize(512, 512, { fit: "cover" })` applies EXIF orientation and centre-crops (`autoOrient` defaults to `false`, constructor docs). Add a crop UI only if a centre crop disappoints. Options: `react-easy-crop` 6.2.5 (MIT), `react-image-crop` 11.1.2 (ISC) (npm; neither evaluated).
- **Format:** `.webp({ quality })` (default 80, `effort` 0–6) or `.avif()` (default 50, `effort` 0–9) ([output](https://sharp.pixelplumbing.com/api-output/)). WebP encodes faster and every browser we target shows it (Inferred).
- **EXIF/GPS:** "By default all metadata will be removed" unless `keepMetadata()`/`withMetadata()` is called (output docs). So re-encoding strips location data with no extra code.
- **Client-side pre-processing** (canvas → `toBlob("image/webp" or "image/jpeg")`) also drops EXIF and keeps the body small. It may turn iPhone HEIC into a format `sharp`'s prebuilt binaries can read (prebuilt `sharp` lacks HEIC; Source, `node_modules/sharp/lib/index.d.ts:825`; the browser part is Not confirmed). The server must still re-encode, since anyone can post to the action.

### Serving

- Our `<img>` avatar needs no `remotePatterns`. If `next/image` is used for avatars later, add the bucket's host to `images.remotePatterns` (Docs, `next-docs/app/api-reference/components/image.md:539-617`).
- Vercel Image Optimization would bill transformations ($0.05–0.0812 per 1k; Hobby 5k/month), cache reads and writes ([pricing](https://vercel.com/docs/image-optimization/limits-and-pricing)). Since we already produce a small square WebP at upload, serving it as-is (or with `unoptimized`) avoids that (Inferred).
- Key per upload: `avatars/<userId>/<random>.webp`, `Cache-Control: public, max-age=31536000, immutable`. A new key on every change busts caches without purging (Inferred).

### Cleanup

- **On replace:** after `image` is saved, delete the previous key if it's one of ours. Deletes are free on Vercel Blob, R2 and Tigris (pricing pages). A failed delete leaves an orphan; harmless, sweepable later.
- **On account deletion:** list and delete `avatars/<userId>/`. Hook options (Source, `core/types/init-options.d.mts:910-945`, `1316-1326`):
  - `user.deleteUser.afterDelete(user)`: only for `/delete-user`, which is how `deleteAccountWithCode` deletes.
  - `databaseHooks.user.delete.after`: any delete, including an admin one later.
  - Run it with `after()` so a storage hiccup doesn't fail the deletion; it's already wired as `backgroundTasks` (Source, `src/server/auth/index.ts:32`). Add a mention to the privacy notice if it lists stored data.

### Local development

- **S3-compatible providers:** an S3 server in `compose.yaml` beside Postgres and Redis.
  - MinIO is a poor choice now: the repo was archived on 2026-04-25 and community builds are source-only ([github.com/minio/minio](https://github.com/minio/minio)).
  - Alternatives: SeaweedFS, Garage, or a maintained MinIO image (Chainguard's). From community write-ups only, Not confirmed.
  - Or a filesystem adapter behind the same small `putAvatar`/`deleteAvatar` interface, used when `NODE_ENV=development` (Inferred).
- **Vercel Blob:** no local emulator; development uses a real store through `vercel env pull`, and client-upload callbacks need ngrok (client upload docs). The repo already has an ngrok script (`package.json`, `ngrok`).

## 5. Better Auth

- **Setting it:** `auth.api.updateUser({ body: { image }, headers })` on the server, as `updateProfile` already does for names (Source, `src/server/auth/actions.ts:56`), or `authClient.updateUser({ image })` ([users & accounts](https://www.better-auth.com/docs/concepts/users-accounts.md)). It updates the row and re-sets the session cookie (Source, `ba/api/routes/update-user.mjs:54-72`).
- **No validation of `image`:**
  - The body schema is `z.record(z.string(), z.any())`. `image` is written as given; only `email` is refused (Source, `update-user.mjs:13`, `52-66`).
  - Since `/update-user` must stay open for the language switcher, a user could set `image` to any URL (a tracking pixel, a huge file) or junk.
  - Guard it with `databaseHooks.user.update.before`, which can return `false` or replace the data (Source, `core/types/init-options.d.mts:1302-1314`): accept `image` only if it is null or starts with our public avatar base. The hook also sees our own server-side updates, which pass (Inferred).
- **Providers:** none configured. If Google etc. are added later, providers map their picture to `image` (e.g. Google's `picture`, Source, `core/social-providers/google.mjs:131`). That would be a third-party URL in `image` and would need the guard above to allow it, or be copied into our bucket.
- **Docs on avatars or uploads:** none beyond the `updateUser({ image: "https://…" })` example (users & accounts page).

## Recommendation (not a decision)

1. **Storage: Cloudflare R2**, public bucket on a custom domain (e.g. `cdn.<our domain>`), accessed over the S3 API. It costs nothing at our scale, has no egress fees, and the code moves to Tigris, B2 or S3 by changing four env vars. Use `aws4fetch` 1.0.20 (MIT, tiny) or `@aws-sdk/client-s3`. Choose **Tigris** instead if the domain shouldn't move to Cloudflare: also S3, also free egress, and provisioned through the Vercel Marketplace. Vercel Blob is the least setup, but it's the costliest per GB served, proprietary, and has no local story.
2. **Upload:** pencil menu → "Upload photo" → file input (`accept="image/*"`) → client centre-crops and scales to ~1024 px on a canvas → `uploadAvatar(formData)` Server Action:
   - checks the session and the size, then decodes with `sharp` (`autoOrient`, `failOn` default);
   - makes a 512×512 WebP, which drops EXIF;
   - `PUT avatars/<userId>/<random>.webp`, then `updateUser({ image })`;
   - deletes the old key in `after()`.
   - No `bodySizeLimit` change needed if the client downsizes; otherwise raise it to `4mb` and stay under Vercel's 4.5 MB.
3. **Choose an avatar:** dialog with 2–4 CC0 styles (for example Lorelei, Notionists, Thumbs, Shapes, so no attribution is needed), 12 random-seed tiles, Shuffle. Tiles render client-side from lazily imported `@dicebear/core` + the chosen style JSON. Save sends `{ style, seed }` to a Server Action, which re-renders on the server, converts to WebP with `sharp`, and stores it like an upload (option D). Every `image` is then one of our bucket URLs, and later DiceBear releases can't change a saved avatar.
4. **Guards:** a `databaseHooks.user.update.before` that rejects any `image` outside our avatar base URL, and `afterDelete` cleanup of `avatars/<userId>/`.
5. **Local dev:** a filesystem adapter in development (or an S3 container), behind the same two functions.

## Open questions

- Is the production domain on Cloudflare DNS, or willing to be? That decides R2 (custom domain needed for production) vs Tigris.
- Is a crop/zoom step wanted at launch, or is a centre crop acceptable?
- Which DiceBear styles? CC BY styles (Adventurer, Micah, Big Smile…) are fine commercially but need a visible credit line.
- Should picking a generated avatar be offered at sign-up as a default (seeded from the handle) instead of initials?
- Keep only the latest file per user, or a short history?
- Does the privacy policy need a line on stored profile photos and their deletion?
