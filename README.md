# Next.js template

My starting point for new Next.js projects.

## What's included

- **Next.js 16** with React 19, Cache Components and React Compiler
- **Tailwind CSS 4** with light, dark and system themes ([@wrksz/themes](https://www.npmjs.com/package/@wrksz/themes))
- **English and Polish** with [next-intl](https://next-intl.dev)
- **Database**: Postgres on [Neon](https://neon.com) with [Drizzle](https://orm.drizzle.team)
- **Sign-in codes by email** with [Better Auth](https://www.better-auth.com), with sessions in [Upstash Redis](https://upstash.com)
- **Emails** with [Resend](https://resend.com) and [React Email](https://react.email)
- **Cookie consent** with [c15t](https://c15t.com), which loads Google Analytics only after a visitor accepts
- **Visits and page speed** with [Vercel Web Analytics](https://vercel.com/docs/analytics) and [Speed Insights](https://vercel.com/docs/speed-insights), which don't wait for consent. Enable both in the Vercel dashboard
- **URL state** with [nuqs](https://nuqs.dev)
- Sitemap, robots.txt and security headers
- Environment variables checked with [Zod](https://zod.dev), and linting with [Biome](https://biomejs.dev)

The sign-in page at `/sign-in` also creates accounts. Links to it open the same form in a modal.

## Start a new project

1. Create a repository from this template and clone it:

   ```bash
   gh repo create my-app --template pauksztello/nextjs-template --private --clone
   ```

2. Install the packages with [Bun](https://bun.sh):

   ```bash
   bun install
   ```

3. Copy `.env.example` to `.env.local` and fill in every value:

   ```bash
   cp .env.example .env.local
   ```

4. Create the database tables:

   ```bash
   bun db:generate
   bun db:migrate
   bun consent:migrate
   ```

5. Start the site at [localhost:3000](http://localhost:3000):

   ```bash
   bun dev
   ```

In development, sign-in codes are printed in the terminal instead of emailed.

### Make it yours

- `name` in `package.json`
- Site title and texts in `src/i18n/messages/`
- Languages in `src/i18n/routing.ts`
- Home page in `src/app/[locale]/page.tsx`, and `src/app/favicon.ico`

## Commands

| Command               | What it does                                                 |
| --------------------- | ------------------------------------------------------------ |
| `bun dev`             | Start the development server                                 |
| `bun run build`       | Build for production                                         |
| `bun lint`            | Check the code with Biome                                    |
| `bun format`          | Format the code                                              |
| `bun db:generate`     | Create a migration after changing the database schema        |
| `bun db:migrate`      | Apply migrations                                             |
| `bun db:studio`       | Browse the database                                          |
| `bun auth:generate`   | Update the auth tables after changing the Better Auth config |
| `bun consent:migrate` | Create or update the cookie consent tables                   |

## Structure

```
src/
  app/          Pages and API routes
  components/   Shared components
  i18n/         Languages and texts
  lib/          Code used in the browser
  server/       Server-only code: auth, database, emails, env
docs/           Decisions and research
```

## Deploy to Vercel

Add the variables from `.env.example`, plus `NEXT_TELEMETRY_DISABLED=1`, and keep Vercel's system environment variables turned on. The build stops if one is missing.

For emails, [verify your domain](https://resend.com/domains) in Resend first.
