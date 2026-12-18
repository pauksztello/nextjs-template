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

**Handle**:
The unique lowercase name people find an account by, shown after an @. Every account has one from sign-up, generated until the person changes it.
_Avoid_: Username (except for Better Auth's field of that name), nickname, display name

**Email address**:
The one address an account signs in with and gets the app's emails at, lowercased but otherwise as the person typed it. Every account has exactly one, and no two accounts share it, or its mailbox.
_Avoid_: Login, contact email, username

**Mailbox**:
The inbox an email address delivers to. Several spellings can reach one: Gmail ignores dots and a `+tag`, and treats googlemail.com as gmail.com. Elsewhere each spelling is its own mailbox (docs/adr/0006-gmail-addresses-compared-canonically.md). Two addresses reach one mailbox when their canonical forms are equal.
_Avoid_: Inbox owner; "canonical email" as a name for the email address itself

**Pending email address**:
The address someone asked to change their email address to, before they've entered the code sent to it. It isn't the account's email address until then.
_Avoid_: New email, unverified email

**Code**:
The six digits emailed to prove someone reads a mailbox: to sign in, delete the account, disconnect Google, or change the email address, which takes two, one from each address. A code works once, for 5 minutes and 3 tries.
_Avoid_: OTP (except for Better Auth's API), PIN, password

**Sign-in method**:
A way to sign in to an account: an email code, which every account has, or Google, which an account can connect and disconnect.
_Avoid_: Connected account, linked account, provider, login method

**Session**:
One browser or app signed in to an account, on one device. Signing in starts one; signing out, from it or from settings, ends it. Each remembers the device's browser and system, the city and country it signed in from, when it signed in and the day it was last active. The app's own text may call a session a device ("Sign out of other devices"); issues and code call it a session, and keep "device" for the browser and system it runs on.
_Avoid_: Login, logged-in device; "device" for the session itself outside the app's text
