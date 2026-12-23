# A code, not the session's age, gates sensitive settings actions

Better Auth lets a session delete its account, unlink a sign-in method or list its account's sessions only if it signed in less than `session.freshAge` ago, one day by default. We set `freshAge: 0`, which turns that check off. What deleting the account and changing the email address ask for instead is a code from the account's inbox, emailed and checked by our Server Actions (`src/server/auth/user-code.ts`), on top of the session. A session is a day old or older most of the time, so the age check alone would refuse most people; the code proves the inbox whenever they ask.

Better Auth's types call `freshAge: 0` "not recommended", and its docs advise against it unless deletion is verified another way. Here it is: deleting takes a code, and the paths that relied on the age check are closed over HTTP.

Disconnecting Google relied on the age check too, but asks only "Disconnect Google?". It neither lets anyone in nor locks the owner out: a code to the account's email address always signs in. At first it took a code as well, only because it was behind the same check. The most a stolen session gains is a nuisance. Connecting the same Google account again is one tap, except after moving off that Gmail address (ADR 0005), which the question says.

## Considered options

- **Keep the default and sign in again with the code.** What was built first: the dialog emailed a sign-in code, and the action signed in a second time to get a fresh session. It left the earlier session alive and listed beside the new one, the email to confirm a deletion carried a code that also signed in, and listing sessions had to read Better Auth's internal adapter, because its own endpoint refused sessions older than a day.
- **A short `freshAge`, such as 10 minutes.** Keeps the second sign-in and all it brings, and listing sessions would work for ten minutes after signing in.

## Consequences

- Over HTTP, Better Auth answers only the paths in `httpPaths` (`src/server/auth/index.ts`), those the browser and the proxy call. `/list-sessions`, `/unlink-account`, `/email-otp/verify-email` and `/email-otp/check-verification-otp` must stay off that list. The first two would answer any session, however old, and the other two would let anyone who knows an email address use up, or guess at, a code sent to it. Server code calls them through `auth.api`, which the list doesn't touch.
- Over HTTP only sign-in codes can be asked for (`hooks.before`), and no code can be checked without signing in with it. Codes for settings actions are made and checked by Server Actions alone, which count how many they send per account. Sign-in codes are counted per mailbox (`src/server/auth/code-limit.ts`).
- An endpoint that a plugin or a Better Auth release adds is closed until it's listed. Before listing one, check whether it uses `freshSessionMiddleware`: with `freshAge: 0` that guards nothing.
- A test keeps a two-day-old session listing and signing out others (`src/test/sessions.test.ts`), and others keep the closed paths closed (`src/test/http-paths.test.ts`).
