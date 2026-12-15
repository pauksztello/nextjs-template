# Local databases for development

Researched 2026-12-15 against Neon's docs, Upstash's docs, the `postgres` and `redis` Docker images, Serverless Redis HTTP 0.0.10, PGlite 0.6.0 and pglite-socket 0.3.0, and the installed `pg` 8.23, `@effect/sql-pg` 4.0.0 and `@upstash/redis` 1.41.1. This is research, not a decision record.

How to read it:

- Nothing here was **tested**. No container was run and nothing was installed.
- **Docs** claims link to official documentation. **Source** claims link to code, or name the file in `node_modules`.
- **Inferred** and **not confirmed** are marked as such.

## Summary

- **Recommendation:** one `compose.yaml` with Postgres 18, Redis 8.4 and Serverless Redis HTTP (SRH). It works offline, needs no account, and resets with one command. Both database URLs point at the same local Postgres.
- Use a **Neon branch** (a dev branch, or Vercel preview branches) for the last check before merging. That is where the pooler, SSL and Neon's Postgres build are really exercised.
- **Neon Local is not local Postgres.** It is a Docker proxy to cloud branches, so it needs internet and an API key. Its self-signed certificate is also likely to break c15t (source, not tested).
- **PGlite** works with `pg` over TCP, but several connections go through a multiplexer that its README says may not cover every case. c15t opens its own connections. Too risky as the default.
- **Upstash has no official local server.** Its docs point to SRH, a community proxy. SRH's last release was in May 2024. It handles `multi()` / `exec()`, but concurrent transactions need `SRH_MAX_CONNECTIONS` raised.
- **Redis version matters.** Our `increment` uses `EXPIRE … NX`, which needs Redis 7.0 or later. The Redis 6.2 image in Upstash's CI example would fail.

## 1. What the app needs

From `src/server/db/index.ts`, `src/server/env.ts`, `drizzle.config.ts`, `src/server/consent/config.ts` and `src/server/auth/secondary-storage.ts`:

| Variable                   | Read by                                              | Locally needs                                        |
| -------------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| `DATABASE_URL`             | App, via a `pg` `Pool`                               | Any Postgres URL                                     |
| `DATABASE_URL_UNPOOLED`    | `drizzle-kit migrate`, and c15t via `@effect/sql-pg` | A direct connection that keeps `-c search_path=c15t` |
| `UPSTASH_REDIS_REST_URL`   | `@upstash/redis`                                     | An HTTP endpoint that speaks Upstash's REST API      |
| `UPSTASH_REDIS_REST_TOKEN` | `@upstash/redis`                                     | The bearer token that endpoint expects               |

Redis commands used: `GET`, `GETDEL`, `SET … EX`, `DEL`, and a transaction (`multi()` → `POST /multi-exec`) holding `INCR` and `EXPIRE … NX`.

- `@upstash/redis` sends `multi().exec()` to the `/multi-exec` endpoint and `pipeline()` to `/pipeline` (source: `node_modules/@upstash/redis/src/pkg/pipeline.ts`, line 357).
- It accepts `http://` as well as `https://` URLs (source: `src/pkg/http.ts`, line 162). `z.url()` in `env.ts` also accepts `http://localhost:8079`.
- `EXPIRE`'s `NX` option exists "since 7.0.0" ([Redis docs](https://redis.io/docs/latest/commands/expire/)). Upstash supports the Redis protocol up to 8.4 ([Upstash compatibility](https://upstash.com/docs/redis/overall/rediscompatibility.md)).
- c15t adds `-c search_path=<schema>` as a startup option to its URL (source: `node_modules/@c15t/backend/dist/db/connect.js`, line 33).

### SSL, which decides some options

| Client                  | `sslmode` in the URL                                                                                                                                                                                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pg` (app)              | `disable`, or none: no TLS. `no-verify`: TLS without checking the certificate. `require`: TLS **with** checks, unlike libpq (source: `node_modules/pg-connection-string/README.md`)                                                                              |
| `@effect/sql-pg` (c15t) | `disable`, `require`, `verify-*`, `prefer`, `allow`. **`no-verify` is rejected** as "Unrecognized sslmode". The certificate is checked unless `ssl` options say otherwise (source: `node_modules/@effect/sql-pg/src/PgConnection.ts`, lines 66-69 and 2359-2374) |

With no `sslmode`, both connect without TLS (source: `PgConnection.ts`, line 2247). So a local Postgres without TLS needs nothing extra.

## 2. Postgres options

| Option                       | Offline | Account or key | Weight                       | Closeness to production                  | Verdict              |
| ---------------------------- | ------- | -------------- | ---------------------------- | ---------------------------------------- | -------------------- |
| Postgres 18 in Docker        | Yes     | No             | One container                | Same major version, no pooler, no TLS    | **Daily use**        |
| Postgres.app or Homebrew     | Yes     | No             | Native process, no VM        | Same as Docker                           | Good without Docker  |
| Neon dev branch in the cloud | No      | Neon           | Nothing local                | Real Neon, real pooler                   | **Pre-merge checks** |
| Neon Local (Docker proxy)    | No      | Neon API key   | One container plus the cloud | Real Neon, but through a proxy           | Not recommended      |
| PGlite + pglite-socket       | Yes     | No             | One Bun process              | Postgres in WASM, single-user underneath | Not recommended      |

### 2.1 Neon's default version

Neon supports Postgres 14 to 19, and **18 is the default** for new projects ([Neon compatibility](https://neon.com/docs/reference/compatibility.md)). Check the production project's version in the console. The local image should match it (inferred).

### 2.2 Postgres in Docker (recommended)

- The official image has `18`, `18-alpine` and `18.7` tags ([Docker Hub](https://hub.docker.com/_/postgres)).
- **From 18 on, mount the volume at `/var/lib/postgresql`**, not `/var/lib/postgresql/data`. The image's `PGDATA` became `/var/lib/postgresql/18/docker` ([Docker Hub](https://hub.docker.com/_/postgres)). Older guides use the old path.
- `POSTGRES_PASSWORD` is required. `POSTGRES_USER` defaults to `postgres`. `POSTGRES_DB` names the first database ([Docker Hub](https://hub.docker.com/_/postgres)).
- Connection strings, same for both variables:

```dotenv
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/app
DATABASE_URL_UNPOOLED=postgresql://postgres:postgres@localhost:5432/app
```

- `drizzle-kit migrate` records applied migrations in `drizzle.__drizzle_migrations` ([Drizzle docs](https://orm.drizzle.team/docs/drizzle-kit-migrate)). Dropping the volume clears that too, so a reset replays every migration (inferred).

What it does not reproduce:

- **The pooler.** Neon's pooled URL runs PgBouncer in transaction mode. `SET`/`RESET`, SQL-level `PREPARE` and `LISTEN`/`NOTIFY` don't work there, and `search_path` can carry over between clients ([Neon pooling](https://neon.com/docs/connect/connection-pooling.md)). Locally the "pooled" URL is direct, so code that relies on session state works locally and breaks on Neon. Only a Neon branch catches that.
- **TLS** and Neon's own Postgres build and extensions (inferred).

### 2.3 Postgres.app or Homebrew, without Docker

- **Postgres.app 3.0** (2026-11-19) comes as a download with every supported version, 14.25 to 19.0, including **18.7** ([release](https://github.com/PostgresApp/PostgresApp/releases/tag/v3.0)). Servers now stop when you log out ([release](https://github.com/PostgresApp/PostgresApp/releases/tag/v3.0)).
- Its defaults are `localhost:5432`, your macOS user name, and no password ([postgresapp.com](https://postgresapp.com/)). So the URL is `postgresql://<your-user>@localhost:5432/app`, after `createdb app`.
- **Homebrew** has `postgresql@18` at 18.7 (source: [Homebrew formula API](https://formulae.brew.sh/formula/postgresql@18)). Start it with `brew services start postgresql@18` (inferred, standard Homebrew usage).
- Lightest of all: no VM. The cost is that the version lives on your machine, not in the repo. Redis and SRH would still need Docker or native installs (inferred).

### 2.4 A Neon dev branch in the cloud

- Branches are copy-on-write copies of a parent. Neon suggests one branch per developer, made from production or an anonymised copy ([Neon workflows](https://neon.com/branching/branching-workflows-for-development.md)).
- **Free plan:** 10 branches per project, counting the root. 100 CU-hours per project per month. 1 GB storage per project. Scale to zero after 5 minutes, which can't be turned off ([Neon plans](https://neon.com/docs/introduction/plans.md)). The first query after idling waits for a cold start (inferred).
- CLI ([install](https://neon.com/docs/cli/install.md)): the npm package and command are now `neon`. `neonctl` remains an alias, and the Homebrew formula is still `neonctl`.

```bash
bunx neon login
bunx neon branches create --name dev/<you> --parent production
bunx neon connection-string dev/<you> --pooled   # DATABASE_URL
bunx neon connection-string dev/<you>            # DATABASE_URL_UNPOOLED
bunx neon branches reset dev/<you> --parent      # reset to the parent's current state
```

Sources: [branches](https://neon.com/docs/cli/branches.md), [connection-string](https://neon.com/docs/cli/connection-string.md). `--pooled` adds the `-pooler` host suffix. Without it the string is direct.

- **Reset copies production data**, including personal data, into the dev branch. Neon suggests an anonymised parent if production holds PII ([Neon workflows](https://neon.com/branching/branching-workflows-for-development.md)).
- **Vercel previews:** the Vercel-Managed Integration can create a `preview/<git-branch>` branch for each preview deployment and inject `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) for it. Those branches are deleted only with the deployments, which Vercel keeps for 6 months by default ([Vercel-Managed Integration](https://neon.com/docs/guides/vercel-managed-integration)). On Free, each preview branch uses one of the 10 branch slots (inferred from the plan limits).

### 2.5 Neon Local

- It is **a proxy, not a database**. The container listens on 5432 and routes to a branch of a Neon cloud project ([Neon Local docs](https://neon.com/docs/local/neon-local.md)).
- It needs `NEON_API_KEY` and `NEON_PROJECT_ID`, so it needs an account and internet ([docs](https://neon.com/docs/local/neon-local.md)).
- With `PARENT_BRANCH_ID` it creates a branch on start and deletes it on stop. With `DELETE_BRANCH=false` and `.git/HEAD` mounted, it keeps one branch per Git branch ([docs](https://neon.com/docs/local/neon-local.md)). On macOS, Docker Desktop must use gRPC FUSE, not VirtioFS, for branch detection ([docs](https://neon.com/docs/local/neon-local.md)).
- Connection string: `postgres://neon:npg@localhost:5432/<database>?sslmode=no-verify` for `pg` ([README](https://github.com/neondatabase/neon_local)). The docs page gives `sslmode=require` plus `ssl: { rejectUnauthorized: false }`, which would need a code change in `src/server/db/index.ts`.
- **c15t is likely to fail.** `@effect/sql-pg` rejects `sslmode=no-verify` and checks the certificate under `require` (source, section 1). The proxy's certificate is self-signed ([docs](https://neon.com/docs/local/neon-local.md)). Not tested.
- Cost: every run uses a branch slot and Neon compute (inferred). The last image tag dates from 2025-09-25 ([Docker Hub](https://hub.docker.com/r/neondatabase/neon_local/tags)).

It gives no offline work and nothing a plain dev branch doesn't, so it isn't worth the extra parts here.

### 2.6 PGlite with pglite-socket

- PGlite 0.6.0 (2026-11-23) is **Postgres 19.0**. 0.5.17 is Postgres 18.7 ([releases](https://github.com/electric-sql/pglite/releases)). To match Neon's 18, pin 0.5.x.
- `pglite-server --db=./.pglite --port=5432 --max-connections=10` exposes it over TCP. `pg` can connect. SSL is not supported ([pglite-socket README](https://github.com/electric-sql/pglite/tree/main/packages/pglite-socket)).
- PGlite itself is "single user/connection" ([README](https://github.com/electric-sql/pglite)). Several connections are a multiplexer over that one connection, and "not all use cases are guaranteed to work". The default is 1 connection ([pglite-socket README](https://github.com/electric-sql/pglite/tree/main/packages/pglite-socket)).
- Here, the app's `Pool`, drizzle-kit and c15t's own pool would all share that multiplexer. Whether `-c search_path=c15t` as a startup option survives it is not confirmed.
- URL: `postgresql://postgres:postgres@localhost:5432/postgres?sslmode=disable` (inferred from the README's examples).

Lightest option and no Docker, but the least like production.

### 2.7 Docker runtimes on macOS

| Runtime        | Resource use                                                                                                                                                                                                          | Licence                                                                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| OrbStack       | Marked "low CPU", "low power" and "dynamic memory". Docker Desktop is marked as unable to release memory ([OrbStack's comparison](https://docs.orbstack.dev/compare/docker-desktop), vendor's own claims, no numbers) | Free for personal use only. Commercial use needs a paid licence ([licensing](https://docs.orbstack.dev/licensing))                         |
| Docker Desktop | Electron app ([same comparison](https://docs.orbstack.dev/compare/docker-desktop))                                                                                                                                    | Free for personal use and companies under 250 staff **and** $10M revenue ([Docker](https://docs.docker.com/subscription/desktop-license/)) |
| Colima         | VM defaults: 2 CPUs, 2 GiB memory, 100 GiB disk. `brew install colima` ([README](https://github.com/abiosoft/colima))                                                                                                 | MIT ([README](https://github.com/abiosoft/colima))                                                                                         |

The compose file below works with any of them (inferred).

## 3. Upstash Redis options

| Option                                 | Offline | Weight               | Closeness to production              | Verdict                    |
| -------------------------------------- | ------- | -------------------- | ------------------------------------ | -------------------------- |
| Redis + SRH in Docker                  | Yes     | Two small containers | Same REST API, real Redis underneath | **Daily use**              |
| Redis + up-redis in Docker             | Yes     | Two small containers | Same, more tests, very little use    | Backup if SRH fails        |
| Separate Upstash database              | No      | Nothing local        | Real Upstash                         | Free plan: 1 database only |
| Swap `@upstash/redis` for a TCP client | Yes     | One container        | Different client from production     | Changes app code           |

### 3.1 Upstash's own local option

There is none. Upstash's SDK docs recommend **Serverless Redis HTTP (SRH)** for "local development or offline work", and call it a community project ([Upstash docs](https://upstash.com/docs/redis/sdks/ts/developing.md)). A web search found no official emulator.

### 3.2 SRH (recommended, with care)

- A proxy that speaks Upstash's REST API to a normal Redis. It implements `/pipeline` and `/multi-exec`, and Upstash's base64 response encoding ([README](https://github.com/hiett/serverless-redis-http), [router source](https://github.com/hiett/serverless-redis-http/blob/master/lib/srh/http/base_router.ex)).
- Configuration: `SRH_MODE=env`, `SRH_TOKEN`, `SRH_CONNECTION_STRING`, `SRH_MAX_CONNECTIONS` (default 3) ([README](https://github.com/hiett/serverless-redis-http)).
- **Concurrent transactions fail with the default pool.** With more parallel `multi()` calls than connections, SRH reuses a connection mid-transaction and Redis answers "MULTI calls can not be nested". The author's workaround is `SRH_MAX_CONNECTIONS=50`. The issue is still open ([issue #25](https://github.com/hiett/serverless-redis-http/issues/25)). Our rate limiting runs `multi()` per request, so raise it (inferred).
- **Redis version.** Upstash's GitHub Actions example uses `redis-stack-server:6.2.6` ([Upstash docs](https://upstash.com/docs/redis/sdks/ts/developing.md)). `EXPIRE … NX` needs 7.0, so that image would fail our `increment`. Use `redis:8.4-alpine`, which matches Upstash's 8.4 protocol level (tag checked on [Docker Hub](https://hub.docker.com/_/redis)).
- **Maintenance.** Last release 0.0.10 on 2024-05-11. Last commit 2026-01-06, a CI fix. Nine open issues (source: [GitHub API](https://github.com/hiett/serverless-redis-http/releases)). The image is built for amd64 and arm64 (source: [Docker Hub](https://hub.docker.com/r/hiett/serverless-redis-http/tags)). It works for our five commands on paper, but don't expect fixes.
- Other known gaps don't affect us: `UNLINK` with no keys, `ZRANGE … LIMIT`, RedisJSON, and tokens in query strings ([README](https://github.com/hiett/serverless-redis-http)). `@upstash/ratelimit` 2.1+ scripts fail on SRH ([issue #40](https://github.com/hiett/serverless-redis-http/issues/40)), which matters only if we add that package.

### 3.3 up-redis

A newer TypeScript rewrite of SRH on Bun. It gives each transaction its own connection, and is tested against Redis 6 to 8 and Valkey 9 ([README](https://github.com/Coriou/up-redis)). It has 3 stars and was announced in SRH's issue #25 by its author ([comment](https://github.com/hiett/serverless-redis-http/issues/25)). Worth trying if SRH misbehaves, not as the default.

### 3.4 A separate Upstash database

The free plan allows **1 database**, 500K commands a month and 250 MB ([Upstash pricing](https://upstash.com/docs/redis/overall/pricing.md)). If production uses that free database, a dev database needs a second account or a paid plan (inferred). Needs internet.

### 3.5 A TCP client locally

Swapping in `ioredis` or Bun's Redis client when `NODE_ENV=development` would drop SRH. It also means production code paths go untested locally, and two clients to maintain. Not recommended.

## 4. Recommended workflow

### `compose.yaml`

```yaml
name: nextjs-template

services:
  postgres:
    image: postgres:18-alpine # match Neon's major version
    ports:
      - "5432:5432"
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
      POSTGRES_DB: app
    volumes:
      - postgres:/var/lib/postgresql # 18+ path, not .../data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d app"]
      interval: 2s
      timeout: 3s
      retries: 15

  redis:
    image: redis:8.4-alpine # EXPIRE NX needs 7.0+, Upstash speaks 8.4

  srh:
    image: hiett/serverless-redis-http:0.0.10
    ports:
      - "8079:80"
    environment:
      SRH_MODE: env
      SRH_TOKEN: local_dev_token
      SRH_CONNECTION_STRING: redis://redis:6379
      SRH_MAX_CONNECTIONS: 50 # parallel multi() calls, see SRH issue #25
    depends_on:
      - redis

volumes:
  postgres:
```

Not tested. Sources: [Upstash's compose example](https://upstash.com/docs/redis/sdks/ts/developing.md), [postgres image](https://hub.docker.com/_/postgres). SRH opens its Redis connection on the first command, so there is no start-up race ([Upstash docs](https://upstash.com/docs/redis/sdks/ts/developing.md)). Redis has no volume, so local sessions and sign-in codes vanish when the container is recreated (inferred). That is acceptable for development.

### `.env.local`

```dotenv
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/app
DATABASE_URL_UNPOOLED=postgresql://postgres:postgres@localhost:5432/app
UPSTASH_REDIS_REST_URL=http://localhost:8079
UPSTASH_REDIS_REST_TOKEN=local_dev_token
```

These are local-only values, not secrets. If Postgres.app or Homebrew Postgres already uses 5432, map `"5433:5432"` and change the port in both URLs.

### Day to day

```bash
docker compose up -d --wait     # start, wait for the health check
bun db:migrate                  # drizzle-kit, uses DATABASE_URL_UNPOOLED
bun consent:migrate             # c15t tables in the c15t schema
bun dev
docker compose stop             # data is kept
```

### Reset

```bash
docker compose down -v          # removes containers and the postgres volume
docker compose up -d --wait
bun db:migrate && bun consent:migrate
```

Named volumes are kept by `down` and removed only with `-v` ([Docker docs](https://docs.docker.com/reference/cli/docker/compose/down/)). To clear only Redis: `docker compose exec redis redis-cli FLUSHALL` (inferred).

### Before merging

Run the migrations and a smoke test against a Neon branch: a personal dev branch (section 2.4) or the Vercel preview branch. That covers what local Postgres can't: the transaction pooler, TLS, and c15t on Neon's direct host.

## 5. Open questions

1. Which Postgres major version the production Neon project runs. The local image should match it.
2. Whether the production Upstash database is on the free plan. That decides whether a cloud dev database is an option.
3. Whether OrbStack's licence fits this project, or whether to use Colima or Docker Desktop.
4. Whether to add the Neon Vercel integration's preview branching, given the 10-branch limit on Free and the 6-month cleanup.
