# Sign-in methods are proven when added, not again on an email change

Connecting Google requires Google's email to match the account's email address (Better Auth's default; `accountLinking.allowDifferentEmails` stays off). That makes the inbox vouch for every Google account connected, so a stolen session can't add its own Google account as a way back in. Changing the email address is confirmed with codes from both the current and the pending email address, and leaves a connected Google account connected. So after a change Google's email may differ from the email address. That mismatch is deliberate: Google was proven when it was added, and the change was proven by both inboxes (docs/research/email-change.md).

## Considered options

- **Disconnect Google on a change, or require disconnecting first.** Either way, someone whose new address isn't their Gmail could never connect that Google account again, since connecting requires a match. Most people changing their address still use Google.
- **`allowDifferentEmails: true`.** It would let a disconnected Google account be connected again after a change, but it reopens the stolen-session backdoor above.

## Consequences

- After a change, "Continue with Google" with the old Gmail still signs in to the account. The change dialog says so when Google is connected, and points to Disconnect.
- Someone who disconnects Google after moving off their Gmail address can't connect that Google account again.
