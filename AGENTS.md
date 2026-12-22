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

### Versions

Add packages with plain `bun add <package>`, which saves a caret range (`^1.2.3`). Exact versions in `package.json` are the user's deliberate pins: keep them exact, and change them only when asked. `drizzle-orm` and `drizzle-kit` are pinned because of bugs in other releases.

## Component folders

A feature's components go in `src/components/<feature>/`, named like its folder in `src/server/` when it has one (`auth`, `consent`). Only components shared across the whole site, such as `list-group.tsx`, sit directly in `src/components/`. `src/components/ui/` is for shadcn components. Keep file names full (`settings/settings-dialog.tsx`, not `settings/dialog.tsx`), so they stay distinct in search.

## Style

The app has its own Apple-like style, in two sizes: the iPhone's below `md`, and a more compact one above. Read `docs/style-guide.md` before adding or changing anything people see: a page, a component, a window, a menu, a form, or its wording. Build from the shared components as they come, and add what's missing to them and to the guide with the change.

## shadcn components

`components.json` uses shadcn's `base-nova` style on Base UI, but many of its components still carry Radix-era patterns. After `shadcn add <component>`:

1. Read Base UI's page for that component (`https://base-ui.com/react/components/<name>.md`, demos included) and the animation handbook (`https://base-ui.com/react/handbook/animation.md`).
2. Bring the generated file in line with them: CSS transitions on `data-starting-style` / `data-ending-style` in place of `animate-in` / `animate-out` keyframes, Base UI's own data attributes and CSS variables in place of `data-[state=…]`, and the layout and iOS details the demos handle (viewport, backdrop sizing).
3. Keep `"use client"` only when the file itself needs the client: it calls a React or Base UI hook (`useState`, `useMemo`, `useContext`, `useToastManager`), or passes a function or class instance into a Base UI part (an event handler, a render function, a manager object like the toast's). Base UI's parts already mark themselves as client, so a wrapper that only adds classes renders fine without it. `useTranslations` alone doesn't count: next-intl runs it on the server too. See `node_modules/next/dist/docs/app/api-reference/directives/use-client.md`.
4. Replace `HugeiconsIcon` from `@hugeicons/react` with `Icon` from `@/components/icon`, and drop `strokeWidth={2}`, which `Icon` sets by default. Biome flags direct Hugeicons imports elsewhere, but its linter is off in `src/components/ui/`, so nothing catches them there.
5. Give it the app's look, below. Beyond that, change only what Base UI's docs justify, and offer any other improvement to the user as a suggestion.

Done when every animation class, state attribute and CSS variable in the file is one Base UI documents for that component, every icon renders through `Icon`, its colors, sizes and corners come from the style guide's scale, and `"use client"` stays only where step 3 calls for it. Link the pages you relied on in your answer.

### The app's look

The components in `src/components/ui/` have the app's look as their default, in place of shadcn's. Restyle a new one to match `docs/style-guide.md` as part of installing it: take its colors, heights, corners and text sizes from the guide's scale, copy a finished neighbour (`button.tsx`, `dropdown-menu.tsx`), and drop the variants nothing uses. For a component that's already here, run `shadcn add` only with `--diff`, and carry over fixes by hand, so the look stays.

A long `className` at the call site that undoes the defaults means a variant is missing: add it to the component, as `Button variant="raised"` is.

Separators in anything with a list in a floating panel are inset from the sides, `variant="inset"`, with shadcn's edge-to-edge kept as `variant="flush"`. `DropdownMenuSeparator` is the example.

### Translated text

User-facing text inside a component in `src/components/ui/` (an `aria-label`, `sr-only` text, a placeholder) is translated in that component: `useTranslations("<Component>")`, with keys in `src/i18n/messages/en.json` and `pl.json`. Every page then gets it in the right language with no props to pass. This holds when installing a component and whenever such text is added or changed.
