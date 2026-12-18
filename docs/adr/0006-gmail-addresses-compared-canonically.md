# One account per mailbox, compared canonically, stored as typed

Gmail documents that dots and a `+tag` in an address don't change the mailbox, and that googlemail.com is gmail.com. So `j.doe@gmail.com`, `jdoe+news@gmail.com` and `jdoe@googlemail.com` reach one person, and Better Auth, which only lowercases, would give them three accounts. Each user now also has `email_canonical`: the address lowercased, and for those two Gmail domains without dots or a `+tag`, on gmail.com (`src/lib/canonical-email.ts`). It is unique, and used only to tell accounts apart. The email address keeps its dots and `+tag` as the person typed them (Better Auth lowercases it): it's what we show, mail and sign in with. A new account whose canonical form already has an account is refused, whether it comes from an email code or Google (`user.validateUserInfo`). So is an email change to another person's mailbox, while a change to another spelling of one's own address is allowed (docs/research/email-normalization.md).

## Considered options

- **Lowercase and trim only.** No risk, but one Gmail inbox keeps opening as many accounts as it has spellings, and people who type their address differently from last time get a second, empty account.
- **Store the canonical form as the email address.** Shows and mails an address the person never typed, which breaks their `+tag` filters, and every path into Better Auth would need wrapping.
- **Sign in to the existing account instead of refusing.** Friendlier, but it hands an account to whoever controls a spelling we judged equal. That's only as safe as the rule, so it would need to stay Gmail-only forever; refusing costs a message and keeps the rule's mistakes harmless.
- **Canonical rules for other providers' `+tags`** (Outlook, Proton, Fastmail). Left out: Exchange first delivers `user+tag` to a mailbox of that exact name, and Google Workspace domains treat dots as part of the address, so only gmail.com and googlemail.com document the rule.

## Consequences

- Someone who signs up as `j.doe@gmail.com` and later types `jdoe@gmail.com` is told this inbox already has an account under another spelling, after entering the code.
- "Continue with Google" whose Gmail is spelled differently from an email-code account's is refused with the same message, as connecting it from settings already was (ADR 0005: Google's email must match). Changing the email address to Google's spelling, which is allowed, makes both work.
- `email_canonical` is unique, so accounts that already exist need it filled in before the column can hold them. There were none outside development when it was added, and the migration history later started again from one initial migration, so no backfill is kept.
