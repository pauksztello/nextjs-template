# Cathoclesia

The words this app uses for its own concepts, so code, issues and conversations say the same thing.

## Accounts

**Avatar**:
The picture that stands for an account wherever it appears. It is a photo, a glyph, or the account's initials when neither is set.
_Avoid_: Profile picture, profile image, pfp, icon

**Photo**:
An avatar the person uploaded and cropped themselves.
_Avoid_: Upload, image, picture

**Glyph**:
An avatar the person picked from generated abstract shapes, each identified by its seed.
_Avoid_: DiceBear avatar, generated avatar, default avatar

**Initials**:
The letters shown as the avatar when the account has no photo or glyph.
_Avoid_: Placeholder, default avatar

**Email address**:
The one address an account signs in with and gets the app's emails at, lowercased but otherwise as the person typed it. Every account has exactly one, and no two accounts share it, or its mailbox.
_Avoid_: Login, contact email, username

**Mailbox**:
The inbox an email address delivers to. Several spellings can reach one: Gmail ignores dots and a `+tag`, and treats googlemail.com as gmail.com. Elsewhere each spelling is its own mailbox (docs/adr/0006-gmail-addresses-compared-canonically.md).
_Avoid_: Inbox owner, canonical email

**Pending email address**:
The address someone asked to change their email address to, before they've entered the code sent to it. It isn't the account's email address until then.
_Avoid_: New email, unverified email

**Sign-in method**:
A way to sign in to an account: an email code, which every account has, or Google, which an account can connect and disconnect.
_Avoid_: Connected account, linked account, provider, login method

**Session**:
One browser or app signed in to an account, on one device. Signing in starts one; signing out, from it or from settings, ends it. Each remembers the device's browser and system, the city and country it signed in from, when it signed in and the day it was last active.
_Avoid_: Device, login, logged-in device
