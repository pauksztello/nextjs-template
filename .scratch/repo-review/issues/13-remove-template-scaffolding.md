# Remove the template scaffolding: this repo is Cathoclesia

Status: resolved

Report: W10, D1 (in part), D2, D3, O1, O2, O8, O9, O10. Spec: `../spec.md`, "The repo is Cathoclesia".

## Remove

- **D2** the example `posts` table from the Drizzle schema, with a generated DROP TABLE migration, and the demo components (`src/components/demo/`) with their uses and message keys.
- The create-next-app home page content and the "Acme Inc." header text. Replace with the plainest Cathoclesia placeholder; don't design a home page here.
- **D3** the sidebar and chart colour tokens in `globals.css` that nothing uses.
- **D1, in part** the unused `src/components/ui/textarea.tsx` and the one unused message key the report names. Keep unused exports inside ui files that are in use: shadcn's generated files stay as generated.

## Rename

`package.json` `name` and `compose.yaml` `name`: `cathoclesia`. Check what the compose rename does to the local `.data/` folders and container names before doing it, and say so in the result; a `bun db:reset` may be needed.

## README

- Title and intro for Cathoclesia; drop the `gh repo create --template` step.
- "What's included": add Google sign-in (on when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set), account settings (name, handle, avatar, changing the email address, sessions, deleting the account), and tests.
- **O2** "Deploy to Vercel": `BLOB_STORE_ID` is required there; `BLOB_READ_WRITE_TOKEN` and `NGROK_URL` are local only. Also the comment in `.env.example`. Check whether connecting a Blob store to the project sets `BLOB_STORE_ID` by itself before wording it.
- **O8** Commands: add `bun run test` (not `bun test`, which skips `.env.local`) and `bun start`.
- **O9** Structure: `components/` is one folder per feature with `ui/` for shadcn; `lib/` is shared by browser and server; list `hooks/`, `test/`, `drizzle/`, `scripts/`, `GLOSSARY.md`, `.scratch/`.
- **O10** in development all emails are printed in the terminal, not only sign-in codes.

## Ask before

Running the DROP TABLE migration against anything but the local database. Generating it and running it locally is in scope.

## Done when

- `grep -ri "acme\|nextjs-template" --exclude-dir=node_modules --exclude-dir=.scratch .` finds nothing.
- The i18n files still have the same keys in both languages.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in 778bd5b, 82b40a8, bd3c155.
