<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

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
