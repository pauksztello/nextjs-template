# Mention what each session stores in the privacy policy

Status: ready-for-human

The privacy policy (`src/app/[locale]/legal/privacy/page.tsx`) has no text yet. When it's written, it must say that each session (see `GLOSSARY.md`) stores:

- the IP address it signed in from, and the browser's user-agent string (Better Auth's own fields)
- the city and country it signed in from, read from Vercel's geolocation headers at sign-in (`src/server/auth/session-location.ts`)
- when it signed in, and when it was last active, to the day

All of it lives in Upstash with the session, and goes when the session ends: on sign-out, when it expires, or when the account is deleted. People see it under Settings → Account → Where you're signed in.
