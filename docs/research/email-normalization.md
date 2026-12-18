# Normalizing email addresses

Researched 2026-12-18 against better-auth **1.7.30** and @better-auth/core 1.7.30 (installed), zod **4.6.7** (installed), the RFCs and provider help pages as served that day, and this repo's code. This is research, not a decision record. No code was changed and no migration was run.

How to read it:

- Paths are short for `node_modules/better-auth/dist/...` (`ba/`) and `node_modules/@better-auth/core/dist/...` (`core/`). Line numbers are from the installed files.
- **Source** means read in installed code or an RFC. **Docs** means a first-party page (provider help, library docs). **Inferred** means reasoned from those, not run or documented.
- Only providers' own pages are cited for provider behaviour. Where a provider says nothing, the text says so.

**What was built** is option B in section 8, for Gmail only (docs/adr/0006-gmail-addresses-compared-canonically.md). Each user has `email_canonical`, made by `canonicalEmail` in `src/lib/canonical-email.ts`: the address lowercased, and for gmail.com and googlemail.com also without dots or a `+tag`, on gmail.com. It is unique and used only to tell accounts apart. The email address is stored, shown and mailed as the person typed it. A new account whose mailbox already has an account is refused, from an email code or Google alike (`user.validateUserInfo` in `src/server/auth/index.ts`, with `mailboxTaken` in `src/server/auth/mailbox-taken.ts`), and so is an email change to another person's mailbox. So the statements about "today" below describe the app before this was built: `J.Doe@gmail.com` and `jdoe@gmail.com` are now one account. The open decisions at the end were settled there: duplicates were judged worth preventing, only Gmail gets a canonical rule, a match is refused rather than signed in to the other account, and no `lower(email)` index or `citext` was added, since `email_canonical` is lowercase and unique.

## Summary

- **The standards say: don't guess.** The local part is case-sensitive and means whatever the receiving domain says it means. Only the domain is case-insensitive. There is no standard equivalence for dots or `+` tags (Source, RFC 5321 §2.3.11, §2.4; RFC 5233 §4).
- **Gmail is the one big documented exception.** For `@gmail.com`, dots don't matter, `+word` reaches the same inbox, and `@googlemail.com` is the same mailbox. For Google Workspace (custom domains), **dots do matter** (Docs, Gmail Help). Outlook, Exchange Online, Proton and Fastmail document `+` tags. Yahoo uses `nickname-keyword`, where the nickname isn't the account name, so nothing can be stripped. Apple documents no `+` tags.
- **Better Auth lowercases, and does nothing else.** Every write and lookup lowercases the whole address. Nothing trims, nothing touches dots or `+`, and there's no option to plug in a normalizer (Source, section 3).
- **So today `J.Doe@gmail.com` and `jdoe@gmail.com` are two accounts.** An email-code sign-in with the undotted form creates a second user, and the code reaches the same person. A Google sign-in whose email differs by dots from an existing account's creates a new user instead of linking, and "Connect Google" in settings refuses with `EMAIL_DOES_NOT_MATCH` (Source, Inferred).
- **The database adds nothing:** `users.email` is a plain `text` with a byte-wise `UNIQUE` constraint. No `citext`, no `lower()` index. Lowercasing is all Better Auth's (Source).
- **The danger runs one way.** Merging addresses that are **different** mailboxes lets one person sign in to another's account, because a code sent to the address they typed lands in their own inbox. Merging is only safe where the provider documents that the forms are one mailbox. Not merging only costs duplicates and lets one inbox open many accounts.
- **Major libraries stop at case.** Django lowercases only the domain. Devise and Auth0 (database connections) lowercase the whole address and Devise trims it. None of them documents stripping dots or `+` tags (Docs, Source).

## 1. What the standards say

- **Local part is case-sensitive; domain isn't.** "The local-part of a mailbox MUST BE treated as case sensitive." Domains "follow normal DNS rules and are hence not case sensitive." The same section discourages relying on it: exploiting local-part case "impedes interoperability and is discouraged" (Source, RFC 5321 §2.4).
- **Only the receiving domain interprets the local part.** "The local-part MUST be interpreted and assigned semantics only by the host specified in the domain part of the address" (Source, RFC 5321 §2.3.11). RFC 6530 §9 repeats this, and concludes that local-part transformations can only happen at the endpoints (Source).
- **Lengths:** local part at most 64 octets, a path at most 256 octets including `<>` (Source, RFC 5321 §4.5.3.1.1, §4.5.3.1.3). The app's 254 limit (`src/lib/email-address.ts:4`) is the usual derived value.
- **Subaddressing (`+`) isn't standardized.** RFC 5233 uses `+` in examples but says the encoding of detailed addresses is "site and/or implementation specific" (Source, RFC 5233 §4). So `a+b@example.org` may be a different mailbox from `a@example.org` on a site that doesn't use `+` (Inferred).
- **Internationalized addresses.** With SMTPUTF8, local parts may be UTF-8, with parsing otherwise unchanged (Source, RFC 6531 §3.2). Domains may travel as A-labels (`xn--…`) or U-labels (§3.2, §3.7). RFC 6530 §10.1 recommends supporting addresses "in Normalized form, using at least Normalization Form NFC", and warns the sender can't be relied on to normalize. §13 notes that lowercasing works for domains "but not for email local parts" (Source).
- **IDN domains** map to ASCII through IDNA. UTS #46 (Unicode 18.0.0, revision 36) does that mapping with NFKC_Casefold, not plain lowercasing, then Punycode (Docs, unicode.org/reports/tr46). So `münchen.de` and `xn--mnchen-3ya.de` are one domain, but no string comparison sees it (Inferred).
- **For this app none of the Unicode cases arise today.** zod 4's default `z.email()` is ASCII-only. Checked against the installed 4.6.7: `zoë@example.com` and `a@münchen.de` fail, `a@xn--mnchen-3ya.de` passes, and so do `JDoe@GMail.com` and `jdoe+x@gmail.com` (Source, `zod/v4/core/regexes.js:34`, run locally). Both the app and Better Auth's OTP routes use it.

## 2. What providers document

| Provider               | Dots ignored                          | Tag form                                      | Other same-mailbox forms                                                                      | Source                                                |
| ---------------------- | ------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Gmail (`@gmail.com`)   | **Yes**                               | `+word`                                       | `@googlemail.com` is the same mailbox                                                         | Gmail Help 7436150, 12096, 10313                      |
| Google Workspace       | **No**: "dots do change your address" | `+word`                                       | none documented                                                                               | Gmail Help 7436150; Workspace Learning Center 9308648 |
| Outlook.com            | not documented                        | `+site`, can't be used to sign in             | aliases are separate, configured addresses                                                    | Microsoft Support, send-from-a-different-address      |
| Exchange Online (M365) | not documented                        | `+tag`, on by default, admins can turn it off | none                                                                                          | Microsoft Learn, plus addressing                      |
| iCloud Mail            | not documented                        | **none documented**                           | `@icloud.com`, `@me.com`, `@mac.com` addresses on one account, but not said to be one mailbox | Apple Support 118230                                  |
| Yahoo Mail             | not documented                        | `nickname-keyword`, opt-in                    | the nickname is set separately, so nothing to strip                                           | Yahoo Help SLN36718                                   |
| Fastmail               | not documented                        | `+anything`, and `anything@user.domain`       | subdomain addressing                                                                          | Fastmail Help 360060591053                            |
| Proton Mail            | not documented                        | `+word`                                       | users can change "capitalization or punctuation" of their own username                        | Proton Support, addresses-and-aliases                 |

Notes:

- Google's dot rule is specific to consumer Gmail. The help page says the opposite for work or school accounts (Docs, 7436150). A `@company.com` address served by Gmail therefore can't be undotted.
- One Workspace admin page says that when matching **address lists** (spam and routing settings), "Periods and plus signs are removed from usernames", with a custom-domain example. That's how admin rules match, not how mail is delivered, and it conflicts in tone with 7436150 (Docs; see section 7).
- Exchange tries the full `+` address first and only falls back to the base address if that fails (Docs, Microsoft Learn). So `sean+x@contoso.com` can be its own mailbox there.
- Outlook.com and Exchange both say plus addresses can't be used to send. Outlook.com says they can't be used to sign in (Docs).

## 3. What Better Auth 1.7.30 does

Everything is a full-string `toLowerCase()` (JavaScript's locale-independent Unicode lowercasing). Nothing calls `trim()` on an email, and nothing knows about dots, `+`, `googlemail.com` or IDNA (Source, grep of `ba/` and `core/`).

- **Writes:** `createUser` and `createOAuthUser` lowercase (`ba/db/internal-adapter.mjs:174`, `:193`). `updateUser` and `updateUserByEmail` lowercase a new email (`:684`, `:697`). The core user schema has `email: z.string().transform(val => val.toLowerCase())` (`core/db/schema/user.mjs:5`).
- **`findUserByEmail`:** queries `email = lower(input)` through the adapter, then rejects the row unless `result.email.normalize("NFC").toLowerCase()` equals the same of the input (`ba/db/internal-adapter.mjs:652-669`). This only rejects; it doesn't make NFC and NFD inputs find the same row in Postgres, whose `text` equality is byte-wise under the default collation (Inferred).
- **Email OTP:** every route lowercases its input, then validates with `z.email()` (`ba/plugins/email-otp/routes.mjs:80-81`, `:222-223`, `:286-287`, `:378`). Sign-in with an address that has no user **creates one** (`:379-394`). A code for an existing user goes to the **stored** address, not the typed one: `email: user?.user.email ?? email` (`:98-102`). Change-email lowercases both addresses (`:612-614`, `:680-681`).
- **Google:** the provider passes Google's `email` and `email_verified` through unchanged (`core/social-providers/google.mjs:128-133`). `handleOAuthUserInfo` first looks up `(providerId, accountId)`, which is Google's `sub`, and only then `findUserByEmail(userInfo.email.toLowerCase())` (`ba/oauth2/link-account.mjs:111-157`). With no email match it **creates a new user** with the lowercased Google email (`:316-323`). Implicit linking compares exact lowercased strings (`:224`, `:277`, `:286-287`).
- **Explicit linking** (`linkSocial`, used by "Connect Google") refuses when `userInfo.email.toLowerCase() !== link.email.toLowerCase()`, unless `accountLinking.allowDifferentEmails` (`ba/oauth2/link-account.mjs:72`). `j.doe@gmail.com` vs `jdoe@gmail.com` fails this (Inferred).
- **Core change-email** lowercases too (`ba/api/routes/update-user.mjs:439`), as do password sign-up (`ba/api/routes/sign-up.mjs:158`) and verification tokens (`ba/api/routes/email-verification.mjs:16-17`). This app doesn't use those paths.
- **Hooks that could carry a policy:** `user.validateUserInfo({ user, source })` runs before `create-user` (every method, `ba/db/internal-adapter.mjs:195-211`), `link-account` and OAuth `sign-in` (`ba/oauth2/link-account.mjs:49`, `:181`, `:228`). It can reject with `{ error }`, not rewrite (`core/types/init-options.d.mts:877-880`, `:94-101`). It doesn't run on email changes, which go through `updateUser`, so `databaseHooks.user.update.before` would be the place there (Source).
- **Google itself** says `email` "may not be unique to this account and could change over time" and shouldn't be the primary key; `sub` should (Docs, Google OpenID Connect). Better Auth already keys accounts on `sub`.
- Whether Google's `email` claim for a Gmail user comes back with the dots the user registered or without them is **not documented** (Inferred: treat it as either).

## 4. What this app does

- **Schema:** `email: text("email").notNull().unique()` (`src/server/db/auth-schema.ts:14`); the migration has `"email" text NOT NULL UNIQUE` (the first migration, since replaced by `drizzle/20261218004850_init/migration.sql`). Byte-wise uniqueness: `A@x.com` and `a@x.com` could both exist if anything wrote around Better Auth (Inferred). Nothing does today.
- **Validation:** `emailAddress = z.email().max(254)` (`src/lib/email-address.ts:4`), used by the change-email dialog and actions (`src/components/settings/change-email-dialog.tsx:86-87`, `src/server/auth/actions.ts:320`).
- **Trimming:** the change-email dialog trims and lowercases (`change-email-dialog.tsx:87`). The sign-in form sends `formData.get("email")` raw (`src/components/auth/sign-in-form.tsx:62`), but its input is `type="email"` (`:151`), and the HTML spec's sanitization for that type strips newlines and leading and trailing whitespace (Docs, WHATWG HTML, Email state). A direct API call with spaces fails Better Auth's `z.email()` (Source, regex has no whitespace).
- **Taken-address check** on change: `findUserByEmail(pendingEmail.toLowerCase())` (`src/server/auth/email-change.ts:42`). Exact match only, so moving to `jdoe@gmail.com` while another account holds `j.doe@gmail.com` is allowed (Inferred).
- **Linking policy:** implicit Google linking by email stays on, with the comment that "An email address that changed owners stays a risk" (`src/server/auth/index.ts:141-144`).

## 5. What others do (first-party only)

- **Django** `BaseUserManager.normalize_email`: "Normalizes email addresses by lowercasing the domain portion of the email address." The local part is kept (Docs, Django 6.1).
- **Devise:** `config.case_insensitive_keys = [:email]` downcases on create, update and lookup; `config.strip_whitespace_keys = [:email]` strips surrounding whitespace (Source, `lib/generators/templates/devise.rb` on `main`).
- **Auth0:** "For Auth0 database connections, all characters are converted to lowercase when saved to the user profile." Other connection types keep the email as received (Docs, user profile structure).
- **Google Cloud** best practices: store usernames and emails "in all lowercase and transform any input to lowercase before comparing", with Unicode normalization (Docs, Google Cloud blog, section 12).
- **Firebase Auth, Clerk, Stripe:** no first-party statement found on dots or `+`. Nothing claimed here.
- None of the sources above strips Gmail dots or `+` tags. That rule comes only from Gmail's own pages.

## 6. Risks either way

**Of not normalizing beyond case (today):**

- **Duplicate accounts for one person.** Someone who signed up as `j.doe@gmail.com` and later types `jdoe@gmail.com` gets a new, empty account, and the code reaches them (section 3, OTP). Same with `@googlemail.com`.
- **Google doesn't find them.** If Google's claim differs by dots from the stored address, "Continue with Google" makes a second user, and "Connect Google" in settings is refused (section 3). Which way it goes depends on the undocumented claim format.
- **Abuse:** one Gmail inbox yields unlimited accounts through dots and `+` tags, all with verified email. That matters only if accounts carry something worth farming (trials, votes, invites, rate limits per user) (Inferred).

**Of normalizing too far:**

- **Account takeover.** With code sign-in, looking up by a canonical form means a code sent to the address someone **typed** opens the account stored under a **different** address. Where the two are different mailboxes (`john.smith@company.com` vs `johnsmith@company.com` on Workspace, or `a+b@` on a site where `+` isn't a separator), that's another person's account. Better Auth sends existing users' codes to the stored address (`routes.mjs:98-102`), which limits this to custom code that resolves canonical → stored without that rule (Inferred).
- **Lockout.** Two different people at a Workspace domain whose names differ by a dot would collide on a canonical unique index; the second couldn't sign up (Inferred).
- **Delivery to the wrong form.** Rewriting the stored address (stripping `+tag`, undotting) changes where mail goes only for Gmail; elsewhere it may bounce or reach someone else (Inferred from section 1).
- **Privacy and user intent.** People use `+tags` to filter and to trace leaks. Showing or mailing a canonical form they didn't type breaks their filters and reveals that the site strips tags (Proton's page notes plus addresses reveal the real one) (Docs, Inferred).
- **Case lowercasing itself** is technically against RFC 5321 §2.4, but it's what Better Auth already does on every path, it's the industry default (section 5), and RFC 5321 discourages relying on case. No change proposed (Inferred).

## 7. Disagreements found

1. **Google, on dots in work accounts.** Gmail Help 7436150 says dots "do change your address" for work or school accounts. The Workspace admin page on address lists says "Periods and plus signs are removed from usernames", with a custom-domain example. The second is about matching admin rules, not delivery, so the help page governs for this question.
2. **Better Auth docs vs source.** The users-accounts docs say nothing about lowercasing or normalization. The source lowercases on every read and write, and adds an undocumented NFC re-check in `findUserByEmail` (`internal-adapter.mjs:662-663`). **Source wins.**
3. **RFC vs Better Auth.** RFC 5321 makes the local part case-sensitive; Better Auth lowercases it. Not a bug to fix: it's the library's fixed behaviour.

## 8. Options

| Option                                         | Store in `users.email`                           | Compare and look up on                                                                 | Display and send to | Gains                                                                             | Costs                                                                                                                                                                                                                                                        |
| ---------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A. Lowercase + trim (today, made explicit)** | lowercased, trimmed, as typed                    | the same                                                                               | stored              | No schema change; matches Better Auth, Devise, Auth0; no takeover or lockout risk | Gmail dot/`+`/googlemail duplicates stay; Google may not link to an OTP account. Only work: trim on the sign-in action too, maybe a `lower(email)` unique index as a backstop                                                                                |
| **B. A plus a canonical column**               | as A, plus `email_canonical` (unique or indexed) | Better Auth keeps using `email`; app checks `email_canonical` at sign-up, change, link | stored (as typed)   | Catches Gmail duplicates and dot/`+` farming; the user's address stays theirs     | A migration and backfill; canonical rules only for domains that document them (`gmail.com`/`googlemail.com`: drop dots and `+tag`, map to `gmail.com`); hooks to keep it in sync. Policy on a hit: reject with "you already have an account", or route to it |
| **C. Rewrite what's stored**                   | canonical form                                   | canonical form                                                                         | canonical           | One column; dots and tags can't make duplicates                                   | Shows and mails an address the user didn't type; breaks their `+` filters; Better Auth lowercases but won't canonicalize, so every entry path needs wrapping; wrong for anything but Gmail                                                                   |

Notes on B:

- Where the check can live: `user.validateUserInfo` for `create-user` (OTP and Google sign-ups) and `link-account` can **reject** a canonical collision (section 3). `databaseHooks.user.update.before` covers email changes. Rejecting is the simple, safe version. Routing a sign-in to the existing account instead ("you signed up as j.doe@…") is friendlier, but is where the takeover risk in section 6 lives, so it should only ever happen within Gmail's documented rules, and the code should still go to the stored address.
- Whether B helps Google linking depends on whether the app also links on canonical match, which Better Auth won't do; it would need `allowDifferentEmails`-style custom logic. Rejecting with a clear message is the conservative path.
- Narrowing the canonical rule to `+` tags on Outlook, Exchange, Proton and Fastmail domains is possible from their pages, but Exchange resolves `user+tag` as its own mailbox first (section 2), so a `+` there isn't always a tag.

## Open decisions

1. Is duplicate-account cost real for this app (support burden, split history), and is farming accounts worth anything to an abuser here?
2. A alone, or B, and if B: which domains get a canonical rule (Gmail only, or more).
3. On a canonical hit: reject at sign-up, or route to the existing account.
4. Whether to add a `lower(email)` unique index or `citext`, as a backstop to Better Auth's lowercasing.

## Links

- RFC 5321 (SMTP): https://www.rfc-editor.org/rfc/rfc5321.html
- RFC 5233 (Sieve subaddress): https://www.rfc-editor.org/rfc/rfc5233.html
- RFC 6530 (EAI overview): https://www.rfc-editor.org/rfc/rfc6530.html
- RFC 6531 (SMTPUTF8): https://www.rfc-editor.org/rfc/rfc6531.html
- UTS #46: https://www.unicode.org/reports/tr46/
- WHATWG HTML, Email state: https://html.spec.whatwg.org/multipage/input.html#email-state-(type=email)
- Gmail, dots: https://support.google.com/mail/answer/7436150
- Gmail, aliases and `+`: https://support.google.com/mail/answer/12096
- Gmail, googlemail.com: https://support.google.com/mail/answer/10313
- Workspace, `+` addresses: https://support.google.com/a/users/answer/9308648
- Workspace, address lists: https://knowledge.workspace.google.com/admin/gmail/advanced/use-address-lists-to-apply-settings-to-specific-people-or-domains
- Google OpenID Connect (`sub`, `email`): https://developers.google.com/identity/openid-connect/openid-connect
- Exchange Online plus addressing: https://learn.microsoft.com/en-us/exchange/recipients-in-exchange-online/plus-addressing-in-exchange-online
- Outlook.com, `+site`: https://support.microsoft.com/en-us/outlook/send-email-from-a-different-address-in-outlook-com
- Apple iCloud addresses: https://support.apple.com/en-us/118230
- Yahoo disposable addresses: https://help.yahoo.com/kb/SLN36718.html
- Fastmail plus and subdomain addressing: https://www.fastmail.com/help/articles/360060591053
- Proton addresses and aliases: https://proton.me/support/addresses-and-aliases
- Django `normalize_email`: https://docs.djangoproject.com/en/stable/topics/auth/customizing/
- Devise initializer template: https://github.com/heartcombo/devise/blob/main/lib/generators/templates/devise.rb
- Auth0 user profile structure: https://auth0.com/docs/manage-users/user-accounts/user-profiles/user-profile-structure
- Google Cloud, account best practices: https://cloud.google.com/blog/products/identity-security/account-authentication-and-password-management-best-practices
- Better Auth users and accounts: https://www.better-auth.com/docs/concepts/users-accounts
