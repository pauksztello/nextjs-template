# Cathoclesia

The Cathoclesia website, built with Next.js.

## What's included

- **Next.js 16** with React 19, Cache Components and React Compiler
- **Tailwind CSS 4** with light, dark and system themes ([@wrksz/themes](https://www.npmjs.com/package/@wrksz/themes))
- **English and Polish** with [next-intl](https://next-intl.dev)
- **Database**: Postgres on [Neon](https://neon.com) with [Drizzle](https://orm.drizzle.team)
- **Sign-in codes by email** with [Better Auth](https://www.better-auth.com), with sessions in [Upstash Redis](https://upstash.com)
- **Google sign-in**, on when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set, and connected or disconnected in settings
- **Account settings**: name, handle, avatar (a photo in [Vercel Blob](https://vercel.com/docs/vercel-blob), re-encoded with [sharp](https://sharp.pixelplumbing.com), or a [DiceBear](https://www.dicebear.com) glyph), changing the email address with a code from each address, the sessions you're signed in with, sign-in methods, and deleting the account. Deleting the account and disconnecting Google are confirmed with a code by email
- **Emails** with [Resend](https://resend.com) and [React Email](https://react.email)
- **Cookie consent** with [c15t](https://c15t.com), which loads Google Analytics only once the visitor's region allows it: after they accept in Europe, Switzerland, Québec and where the location is unknown
- **Visits and page speed** with [Vercel Web Analytics](https://vercel.com/docs/analytics) and [Speed Insights](https://vercel.com/docs/speed-insights), which don't wait for consent. Enable both in the Vercel dashboard
- **URL state** with [nuqs](https://nuqs.dev)
- Sitemap, robots.txt, link previews and security headers
- Environment variables checked with [Zod](https://zod.dev), and linting with [Biome](https://biomejs.dev)
- **Tests** with Bun's test runner, and browser tests with [Playwright](https://playwright.dev), against the local Postgres and Redis

The sign-in page at `/sign-in` also creates accounts. On the site, the same form opens in a dialog.

## Run it locally

1. Install the packages with [Bun](https://bun.sh):

   ```bash
   bun install
   ```

2. Copy `.env.example` to `.env.local`. The database and Redis values already point at the local containers. Fill in the rest:

   ```bash
   cp .env.example .env.local
   ```

3. Start [Docker](https://docs.docker.com/get-started/get-docker/), or [OrbStack](https://orbstack.dev) on a Mac. Then start the site at [localhost:3000](http://localhost:3000):

   ```bash
   bun dev
   ```

   This first starts Postgres and Redis in Docker and applies every migration (`bun db:up`).

In development, emails are printed in the terminal instead of sent.

### Open it from other devices

[ngrok](https://ngrok.com) gives the local site a public `https` address, for a phone or a webhook. Anyone with the address can open the site while the tunnel runs.

1. Once per computer, [install ngrok](https://ngrok.com/download) (`brew install ngrok` on a Mac) and save your [authtoken](https://dashboard.ngrok.com/get-started/your-authtoken) with `ngrok config add-authtoken <token>`.
2. Set `NGROK_URL` in `.env.local` to your [ngrok domain](https://dashboard.ngrok.com/domains), and restart `bun dev`.
3. Run `bun ngrok` in a second terminal. `localhost:3000` keeps working too.

### Local databases

`compose.yaml` runs stand-ins for the production services:

| Container  | Stands in for | Address                 |
| ---------- | ------------- | ----------------------- |
| `postgres` | Neon          | `localhost:5432`        |
| `redis`    | Upstash       | Not exposed             |
| `srh`      | Upstash's API | `http://localhost:8080` |

Their data lives in `.data/`, which git ignores. The local setup doesn't use Neon's connection pooler, so test against a [Neon branch](https://neon.com/docs/introduction/branching) before release. See [docs/research/local-databases.md](docs/research/local-databases.md).

## Commands

| Command               | What it does                                                                        |
| --------------------- | ----------------------------------------------------------------------------------- |
| `bun dev`             | Start the databases, apply migrations, start the dev server                         |
| `bun ngrok`           | Open the running dev server at `NGROK_URL`, over the web                            |
| `bun db:up`           | Start the databases and apply every migration                                       |
| `bun db:down`         | Stop the databases, keeping their data                                              |
| `bun db:reset`        | Delete the local data and start again from empty                                    |
| `bun run build`       | Build for production                                                                |
| `bun start`           | Serve the production build                                                          |
| `bun run test`        | Run the tests against the local databases. Not `bun test`, which skips `.env.local` |
| `bun run test:e2e`    | Build the site and test it in a browser, on desktop and phone                       |
| `bun lint`            | Check the code with Biome. Warnings fail too                                        |
| `bun typecheck`       | Check the types of the app and the tests                                            |
| `bun format`          | Format the code                                                                     |
| `bun db:generate`     | Create a migration after changing the database schema                               |
| `bun db:migrate`      | Apply migrations                                                                    |
| `bun db:studio`       | Browse the database                                                                 |
| `bun auth:generate`   | Update the auth tables after changing the Better Auth config                        |
| `bun consent:migrate` | Create or update the cookie consent tables                                          |

### Browser tests

They run in Chrome on a desktop and in Safari's engine as an iPhone. Install both once, and again after updating Playwright:

```bash
bunx --bun playwright install chromium webkit
```

`bun run test:e2e` builds the site and serves it at `localhost:3100`, so `bun dev` can stay open. Emails go to a fake inbox, never to Resend. When a test fails, open the report, with a recording of each step:

```bash
bunx --bun playwright show-report .playwright/report
```

The build it leaves is for the tests only: run `bun run build` again before `bun start`.

## Structure

```
src/
  app/          Pages and API routes
  components/   Components, one folder per feature; ui/ is shadcn
  hooks/        React hooks
  i18n/         Languages and texts
  lib/          Code shared by the browser and the server
  server/       Server-only code: auth, database, emails, env
  test/         Tests and their fakes; e2e/ is the browser tests
drizzle/        Migrations
scripts/        Setup wizards
docs/           Decisions (adr/) and research
GLOSSARY.md     The app's own words
.scratch/       Issues and specs
```

## Deploy to Vercel

Add the variables from `.env.example` except `BLOB_READ_WRITE_TOKEN` and `NGROK_URL`, which are for local development only, plus `NEXT_TELEMETRY_DISABLED=1`, and keep Vercel's system environment variables turned on. For photos, [connect the production Blob store](https://vercel.com/docs/vercel-blob#connecting-a-store-to-your-projects) to the project, which sets `BLOB_STORE_ID` (see [ADR 0004](docs/adr/0004-store-photos-in-vercel-blob-for-now.md)). The build stops if a variable is missing.

For emails, [verify your domain](https://resend.com/domains) in Resend first.
