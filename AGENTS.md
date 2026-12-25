<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Deployment

There is no production database yet: only the local one from `compose.yaml`. Nothing needs a data migration or a backfill, and a change to the schema may replace the migration history with one initial migration (`bun db:generate --name init` after emptying `drizzle/`), with `bun db:reset` locally.

## Unfinished product

The site isn't deployed and most of its features are still to come, so the code shows what's built so far, not what's planned. When a recommendation depends on whether a feature will exist (say, whether visitors can save or comment), ask the user, or give the answer for both cases. Build only what's asked for now.

## Checks

After changing code, run `bun lint` and `bun typecheck`. Done when both pass. `bun lint --write` sorts imports, formats and applies the safe fixes.

After changing sign-in, settings, navigation or what a page loads per request, run `bun run test:e2e` too. It takes about half a minute.

Fix what a rule reports in the code. Where the rule is wrong about it, add a `biome-ignore` comment with the reason, and leave `biome.json` as it is.

## Browser tests

`src/test/e2e/*.e2e.ts`, set up in `playwright.config.ts`. Import `test` and `expect` from `@/test/e2e/test`, which has the signed-in `account` fixture, `newEmail`, and helpers for codes and settings. Each test runs on desktop and phone: branch on `isMobile` where the two differ. Find elements by role and name. To check what a page shows before its per-request parts load, use `instant()` as `home.e2e.ts` does.

## Agent skills

### Issue tracker

Issues and specs live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default roles, recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Library docs

Library knowledge from training is stale here: dependencies run on recent majors and release candidates. Before adding, configuring or upgrading a library:

1. Get the installed version from `package.json`, or the published one from `npm view <package> dist-tags`.
2. Read that version's official docs. Try the site's `/llms.txt` index first, and append `.md` to page URLs.
3. Where the docs are silent or disagree with the installed package, trust the types and source in `node_modules`.

Done when every API you use is confirmed by one of those sources. Link the pages you relied on in your answer.

### Keyboard shortcuts

For shortcuts, use `@tanstack/react-hotkeys`. Before adding or changing one, read the skills in its package: `node_modules/@tanstack/react-hotkeys/skills/react-hotkeys/SKILL.md` and `node_modules/@tanstack/hotkeys/skills/hotkeys-core/SKILL.md`.

### Versions

Add packages with plain `bun add <package>`, which saves a caret range (`^1.2.3`). Exact versions in `package.json` are the user's deliberate pins: keep them exact, and change them only when asked. `drizzle-orm` and `drizzle-kit` are pinned because of bugs in other releases.

## Loading and changing data

Next's guides are in `node_modules/next/dist/docs/app/`: `getting-started/caching.md`, `getting-started/revalidating.md`, `guides/authentication-with-cache-components.md` and `guides/server-actions.md`.

| Data                                                    | How                                                                                                                                                      |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The same for everyone                                   | `use cache` with `cacheLife` and `cacheTag`                                                                                                              |
| The signed-in user                                      | `getCurrentUser()` (`src/server/auth/current-user.ts`, `use cache: private`), inside `<Suspense>`                                                        |
| Anything else about a user                              | Read on each request, inside `<Suspense>`. Once that's measured to be slow, `use cache` in a function that takes the user's ID                           |
| A user's own change                                     | A Server Action that saves, then calls `updateTag` if the data is cached, or `refresh()` if not. The answer brings the updated page                      |
| A change from outside the site, such as a CMS's webhook | `revalidateTag(tag, { expire: 0 })` in a Route Handler                                                                                                   |
| Signing in, connecting Google, or a check while typing  | `authClient` in the browser. Server Actions run one at a time, so a check would hold up a save                                                           |
| An open window, a draft                                 | React state, or the URL if a link should open it. A draft stays apart from the saved value, which comes from the server as a prop (`use-saved-value.ts`) |

Save in a Server Action rather than from the browser with `router.refresh()` after: Next drops that refresh when the visitor goes back while it loads, and the page keeps the old data.

### Changing the account

- A Server Action wraps `auth.api` (`src/server/auth/actions.ts`). Anyone can call it with any arguments, so it checks them and passes on only the fields it's for. Better Auth's rate limit covers HTTP only: an action that sends something, like an email, counts for itself (`code-limit.ts`).
- Rules about user data go in Better Auth's config (`src/server/auth/index.ts`: `databaseHooks`, a field's `validator`), so they hold however the data is saved.
- A path or body field the browser needs is closed until it's in `httpPaths` or `httpBodyKeys` there. Before opening a path, read `docs/adr/0007-a-code-gates-sensitive-settings-actions.md`: the session's age guards nothing here.
- Whatever changes the user clears `CURRENT_USER_TAG`, with `updateTag` in a Server Action. The language is saved over HTTP, as a beacon that outlives the page (`src/lib/save-locale.ts`), so a hook clears it for `/update-user`. Another path opened to the browser joins the hook.

## Component folders

A feature's components go in `src/components/<feature>/`, named like its folder in `src/server/` when it has one (`auth`, `consent`). Only components shared across the whole site, such as `list-group.tsx`, sit directly in `src/components/`. `src/components/ui/` is for shadcn components. Keep file names full (`settings/settings-dialog.tsx`, not `settings/dialog.tsx`), so they stay distinct in search.

## Style

The app has its own Apple-like style, in two sizes: the iPhone's below `md`, and a more compact one above. Read `docs/style-guide.md` before adding or changing anything people see: a page, a component, a window, a menu, a form, or its wording. Build from the shared components as they come, and add what's missing to them and to the guide with the change.

## shadcn components

`src/components/ui/` has only what the app uses, with the app's look as the default. `components.json` uses shadcn's `base-nova` style on Base UI, but many of its components still carry Radix-era patterns. After `shadcn add <component>`:

1. Read Base UI's page for that component (`https://base-ui.com/react/components/<name>.md`, demos included) and the animation handbook (`https://base-ui.com/react/handbook/animation.md`).
2. Delete the parts, variants, sizes and props nothing uses yet. They can come back from shadcn when something does.
3. Bring the rest in line with Base UI: CSS transitions on `data-starting-style` / `data-ending-style` in place of `animate-in` / `animate-out` keyframes, Base UI's own data attributes and CSS variables in place of `data-[state=…]`, and the layout and iOS details the demos handle (viewport, backdrop sizing).
4. Give it the app's look, with the table below and a finished neighbour (`button.tsx`, `switch.tsx`, `radio-group.tsx`, `dropdown-menu.tsx`).
5. Keep `"use client"` only when the file itself needs the client: it calls a React or Base UI hook, or passes a function or class instance into a Base UI part. Base UI's parts already mark themselves as client. `useTranslations` alone doesn't count: next-intl runs it on the server too. See `node_modules/next/dist/docs/app/api-reference/directives/use-client.md`.
6. Replace `HugeiconsIcon` from `@hugeicons/react` with `Icon` from `@/components/icon`, and drop `strokeWidth={2}`, its default.

| shadcn's                                                                      | Ours                                                                                                      |
| ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `bg-card`, `bg-background` on something that floats                           | `bg-popover`                                                                                              |
| `bg-muted`, `bg-secondary`, `bg-accent`                                       | `bg-foreground/8`, or `/4` under the mouse. `bg-accent` stays only as the hover of something `bg-popover` |
| `text-card-foreground`, `text-secondary-foreground`, `text-accent-foreground` | Nothing, or `text-foreground`: these colors don't exist here                                              |
| `h-8`, `h-9`, `h-10`                                                          | `h-(--control)`, or `min-h-(--row)` for a row                                                             |
| `px-3`, `px-4` at a group's or window's sides                                 | `px-(--inset)`                                                                                            |
| `rounded-md`, `rounded-xl` and the like                                       | The guide's corners                                                                                       |
| `border border-input` around a control                                        | No border, a `bg-input` fill. A checkbox or radio keeps it while unchecked                                |
| `ring-3 ring-ring/50`, `border-ring`                                          | `ring-2 ring-ring`                                                                                        |
| `aria-invalid:border-destructive aria-invalid:ring-…`                         | `aria-invalid:ring-2 aria-invalid:ring-destructive`                                                       |
| `disabled:cursor-not-allowed`                                                 | Nothing                                                                                                   |
| `motion-reduce:`, `motion-safe:`                                              | Nothing: one rule in `globals.css`                                                                        |
| Something smaller than 44 × 44 on mobile                                      | The same, with `after:absolute after:-inset-…`                                                            |

Done when every state attribute and CSS variable in the file is one Base UI documents for that component, and nothing in the left column is left. Link the pages you relied on in your answer.

For a component that's already here, run `shadcn add` only with `--diff`, and carry over fixes by hand, so the look stays. A `className` at a call site that undoes the defaults means a variant is missing: add it to the component, as `Button variant="raised"` is.

### Translated text

User-facing text inside a component in `src/components/ui/` (an `aria-label`, `sr-only` text, a placeholder) is translated in that component: `useTranslations("<Component>")`, with keys in `src/i18n/messages/en.json` and `pl.json`. Every page then gets it in the right language with no props to pass. This holds when installing a component and whenever such text is added or changed.
