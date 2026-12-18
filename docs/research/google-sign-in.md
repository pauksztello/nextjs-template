# Signing in with Google through Better Auth

Researched 2026-12-17 against better-auth 1.7.30 and @better-auth/core 1.7.30 (installed), next 16.5.3, the Better Auth, Google Identity, Google Cloud Help and Vercel docs as served on that date, and this repo's code. This is research, not a decision record. No code was changed, and nothing was run against the database, Google or Vercel.

How to read it:

- **Docs** claims link to the page they come from.
- **Source** claims cite installed files with line numbers. Paths are short for `node_modules/better-auth/dist/...` (`ba/`) and `node_modules/@better-auth/core/dist/...` (`core/`).
- **Inferred** means read from the code paths, not run. **Not confirmed** means I couldn't settle it.
- Where docs and source disagree, the source wins, and it says so.

**What was built** follows the recommendation below, with two differences. Google's tokens are stored as Better Auth writes them to `accounts`. They expire in about an hour, cover only the profile and email address, and no refresh token is issued, so removing them was judged not worth two hooks. Revisit that if offline access is ever requested. And `locale` is checked in `mapProfileToUser` in `src/server/auth/index.ts`, not in the create hook. The seven open decisions were settled this way: (1) Google can sign up as well as sign in; (2) Google links by email to an existing account, as by default, and can also be connected from settings; (3) Google's picture is ignored, so new Google users start with Initials; (4) no Google on Vercel previews: without the credentials the button isn't shown (`googleSignInEnabled`); (5) the tokens are stored, as above; (6) no One Tap; (7) Google sign-in lands in the account's language, through `src/app/api/signed-in/route.ts`. Deleting an account has changed since section 8 was written: its code can no longer sign in (docs/research/account-deletion.md).

## Summary

- **Server config is small.** Add `socialProviders.google: { clientId, clientSecret }`. Its default scopes are `email profile openid`, and the callback is `${baseURL}/callback/google`, which for us is `<origin>/api/auth/callback/google` (Source, `core/social-providers/google.mjs:64-70`, `ba/oauth2/utils.mjs:28-31`). The client call is `authClient.signIn.social({ provider: "google", callbackURL, newUserCallbackURL, errorCallbackURL, additionalData })` (Source, `ba/api/routes/sign-in.mjs:20-117`).
- **OAuth state goes to Redis.** With `secondaryStorage` configured, state is stored as a verification value in Redis for 10 minutes. A signed `state` cookie, valid for 5 minutes, binds it to the browser (Source, `ba/state.mjs:75-85`, `ba/db/internal-adapter.mjs:781-797`).
- **Our `user.create.before` hook runs for Google sign-ups.** So the handle is generated, and Google's `picture` is dropped by our `image: null` (Source, `ba/db/with-hooks.mjs:7-24`, `ba/oauth2/link-account.mjs:316-323`). `mapProfileToUser` runs earlier, inside the provider. It can split `given_name` / `family_name` into our `name` (first name) and `lastName` (Source, `core/social-providers/google.mjs:126-134`).
- **`locale` would default to `en` for every Google sign-up.** Nothing in the Google flow carries the page's language unless we pass it. The way the docs give is `additionalData: { locale }` on `signIn.social`, read in the create hook with `getOAuthState()` and validated there ([OAuth docs](https://www.better-auth.com/docs/concepts/oauth.md); Source, `ba/api/state/oauth.mjs:13-15`).
- **Linking is automatic by default.** Say someone who signed up with an email code later picks Google with the same address. Better Auth links Google to the existing account and signs them in. That's because Google says the email is verified and our email-code users already have `emailVerified: true` (Source, `ba/oauth2/link-account.mjs:166-225`, `ba/plugins/email-otp/routes.mjs:383-390`). The reverse works too: someone who signed up with Google can always sign in with an email code.
- **Google side:** one Web application OAuth client per environment group, a Branding page, and an Audience. Apps asking only for `openid email profile` don't need test users, show no warning and have no 7-day expiry, even in Testing ([Manage App Audience](https://support.google.com/cloud/answer/15549945)). Brand verification only adds our name and logo to the consent screen. Without it, Google shows the domain ([Branding](https://support.google.com/cloud/answer/15549049)).
- **Vercel previews:** Google allows no wildcards in redirect URIs ([OAuth clients](https://support.google.com/cloud/answer/15549257)). The `oAuthProxy` plugin solves this by routing previews through the production callback. But every preview then holds a secret that can "assert provider identities" ([OAuth Proxy](https://www.better-auth.com/docs/plugins/oauth-proxy.md)).
- **One Tap:** later, if ever. It loads Google's script on our pages, which is a consent question under c15t (section 6).
- **Deleting an account needs nothing new.** It works for Google-only users, because they still have an email and can get a code. Better Auth never revokes Google tokens (Source: no caller of `revokeToken` in either package).

**Recommendation:**

- Use the redirect flow with our own button. Turn off neither sign-up nor implicit linking.
- Set `prompt: "select_account"`, and leave `accessType` at its default, so Google issues no refresh token.
- In `mapProfileToUser`, map `given_name` → `name` and `family_name` → `lastName`. Pass `locale` through `additionalData` and validate it in the existing create hook.
- Keep ignoring Google's picture, so new Google users start with Initials.
- Strip the stored tokens in an `account` create/update hook. We don't call Google APIs, so there is nothing to keep them for.
- Don't offer Google on Vercel previews at first. Hide the button there rather than adding `oAuthProxy`.
- Use a separate Google project and client for development (localhost plus the ngrok dev domain) and one for production.

Open decisions for the user:

1. **Sign-up with Google, or only sign-in?** Today an email code creates an account, so allowing Google sign-up matches. The alternative is `disableImplicitSignUp` with an explicit "Sign up with Google" path, or `disableSignUp`.
2. **Auto-link by email, or only from settings?** The default links silently. `disableImplicitLinking: true` makes existing users link from settings with `linkSocial` (section 3).
3. **Google's picture.** Ignore it (recommended), or offer "Use my Google picture" later, copying it into a Photo. That would stretch the glossary's "uploaded and cropped themselves".
4. **Previews:** no Google, or `oAuthProxy` with a shared proxy secret.
5. **Store Google tokens or not.** Recommended: not. The cost is that we can't revoke on deletion.
6. **One Tap now or later.** Recommended: later, decided together with c15t.
7. **Where Google sign-in lands:** the page's language, or the account's saved `locale` (section 2).

## 1. Better Auth's Google provider

### Options (Source, `core/social-providers/google.d.mts:30-60`, `core/oauth2/oauth-provider.d.mts:273-405`)

| Option                          | Default                | What it does                                                                                                                                                                                                                           |
| ------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clientId`                      | required               | A string, or an array. Only the first is used for the code flow; the rest only widen ID-token audience checks ([Google provider](https://www.better-auth.com/docs/authentication/google.md)).                                          |
| `clientSecret`                  | required               | Missing either throws `CLIENT_ID_AND_SECRET_REQUIRED` when the sign-in URL is built (`google.mjs:59-62`).                                                                                                                              |
| `scope` / `disableDefaultScope` | `email profile openid` | Extra scopes are appended (`google.mjs:64-70`). We need nothing more.                                                                                                                                                                  |
| `prompt`                        | none                   | `"select_account"`, `"consent"`, `"login"`, `"none"`, `"select_account consent"`. The docs suggest `select_account` to always show the account chooser ([Google provider](https://www.better-auth.com/docs/authentication/google.md)). |
| `accessType`                    | none (online)          | `"offline"` asks for a refresh token. Google sends one only with `access_type=offline` ([Google web-server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server)).                                                |
| `includeGrantedScopes`          | `true`                 | Sends `include_granted_scopes=true` (`google.mjs:85`). It doesn't matter with only basic scopes.                                                                                                                                       |
| `hd`                            | none                   | Restricts to a Workspace domain. Not for us.                                                                                                                                                                                           |
| `mapProfileToUser`              | none                   | `(profile) => Partial<user>`, merged over the defaults (section 2).                                                                                                                                                                    |
| `disableSignUp`                 | `false`                | No new users through Google at all.                                                                                                                                                                                                    |
| `disableImplicitSignUp`         | `false`                | New users only when the call sends `requestSignUp: true` (`oauth-provider.d.mts:358-362`).                                                                                                                                             |
| `overrideUserInfoOnSignIn`      | `false`                | Overwrites `name`, `image` and mapped fields on every sign-in. **It would trip our `user.update.before` hook** (section 2).                                                                                                            |
| `requireEmailVerification`      | `false`                | Issues no session while the local user is unverified (`oauth-provider.d.mts:382-404`).                                                                                                                                                 |
| `disableIdTokenSignIn`          | `false`                | Turns off `signIn.social({ idToken })` (`oauth-provider.d.mts:310-315`).                                                                                                                                                               |
| `getAccountFields`              | none                   | Extra values for declared `account.additionalFields`.                                                                                                                                                                                  |

A server config with the options recommended above:

```ts
socialProviders: {
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    prompt: "select_account",
    mapProfileToUser: (profile) => ({
      name: profile.given_name ?? "",
      lastName: profile.family_name ?? null,
    }),
  },
},
```

### The callback path

- The `redirect_uri` is built per request as `${ctx.context.baseURL}${getOAuthCallbackPath(provider)}`. The path is `/callback/google` (Source, `ba/api/routes/sign-in.mjs:231`, `ba/oauth2/utils.mjs:28-31`).
- Our `baseURL` is `NEXT_PUBLIC_ORIGIN` and the handler is `src/app/api/auth/[...all]/route.ts`, so the URIs to register are `<origin>/api/auth/callback/google`. That's `http://localhost:3000/api/auth/callback/google` in development and `https://<production host>/api/auth/callback/google` in production ([Google provider](https://www.better-auth.com/docs/authentication/google.md)).
- The token exchange sends the same `redirect_uri` again (Source, `ba/oauth2/callback.mjs:28-33`). So a request served on a host other than `baseURL` fails (Inferred).

### The client call (Source, `ba/api/routes/sign-in.mjs:20-117`)

`authClient.signIn.social({ provider: "google", ... })` takes:

| Param                                                                   | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `callbackURL`                                                           | Where the callback redirects after success. Defaults to `options.baseURL`, our origin (Source, `ba/oauth2/state.mjs:18`).                                                                                                                                                                                                                                                                                                             |
| `newUserCallbackURL`                                                    | Used instead of `callbackURL` when a user was just created (Source, `ba/api/routes/callback.mjs:178`).                                                                                                                                                                                                                                                                                                                                |
| `errorCallbackURL`                                                      | Errors redirect here with `?error=<code>&error_description=...`. Without it they go to Better Auth's own page, `${baseURL}/error` (Source, `callback.mjs:35`, `80-86`). A source comment says the client SDK defaults it to the current URL (`sign-in.mjs:33-37`). The client's only redirect code sets no such default (Source, `ba/client/fetch-plugins.mjs:3-14`). **The source wins: pass it explicitly**, e.g. the sign-in page. |
| `requestSignUp`                                                         | Allows creating a user when `disableImplicitSignUp` is on.                                                                                                                                                                                                                                                                                                                                                                            |
| `additionalData`                                                        | Any record. It rides in the state and is readable on the callback with `getOAuthState()` (section 2).                                                                                                                                                                                                                                                                                                                                 |
| `scopes`, `loginHint`, `additionalParams`, `disableRedirect`, `idToken` | `loginHint` pre-fills the Google account. `idToken` signs in directly with a Google ID token, without a redirect.                                                                                                                                                                                                                                                                                                                     |

- All three URLs pass the origin check against `trustedOrigins`. Relative paths are allowed (Source, `ba/api/middlewares/origin-check.mjs:48-69`).
- The endpoint returns `{ url, redirect: true }`, and the client's redirect plugin sets `window.location.href` (Source, `sign-in.mjs:236-240`, `fetch-plugins.mjs:3-14`).
- It works from a Server Action too: call `auth.api.signInSocial` and `redirect()` to the returned `url`. `nextCookies()` carries the state cookie (Inferred).

### How OAuth state is stored

- `storeStateStrategy` defaults to `"database"` when a database or `secondaryStorage` is set, and to `"cookie"` otherwise (Source, `ba/context/create-context.mjs:138`). The docs agree: "With `secondaryStorage`, state is stored there automatically" ([options](https://www.better-auth.com/docs/reference/options.md)).
- **In our setup** ("database" strategy, Source `ba/state.mjs:75-85`):
  - A random 32-character `state` goes to Google.
  - A **signed `state` cookie** holding the same value is set with `maxAge: 300`, SameSite=Lax (Source, `ba/cookies/index.mjs:23-35`).
  - The state data is stored as a verification value `verification:<id>` in **Redis**, with a TTL until `expiresAt`, 10 minutes. Our schema has no verification table (Source, `ba/db/internal-adapter.mjs:781-797`; `src/server/db/auth-schema.ts`). The data holds callbackURL, codeVerifier (PKCE), errorURL, newUserURL, requestSignUp and `additionalData`.
- On the callback, the value must exist, match the query `state` and match the signed cookie. It's then deleted (Source, `ba/state.mjs:121-142`). A missing or different cookie gives `state_mismatch` / `state_security_mismatch`.
- `"cookie"` strategy would put all of that in an encrypted `oauth_state` cookie instead (Source, `ba/state.mjs:59-74`). We don't need it.

## 2. Our hooks and fields

### Order of events on a Google sign-up (Source, `ba/api/routes/callback.mjs:79-182`, `ba/oauth2/link-account.mjs:99-392`)

1. The state is parsed, and the code is exchanged for tokens (`callback.mjs:97-106`).
2. `getUserInfo` decodes the ID token and builds `{ name, email, image: picture, emailVerified: email_verified, ...mapProfileToUser(profile) }`. **`mapProfileToUser` runs here, first** (Source, `core/social-providers/google.mjs:118-136`).
3. Better Auth looks for an existing `accounts` row by `(providerId, accountId = sub)`, then for a user by email (`link-account.mjs:111-157`).
4. If neither is found and sign-up isn't disabled, it splits off `name` and `image`. The remaining keys that are declared `user.additionalFields` with input allowed (our `lastName`, `locale`) are parsed. Then `createUser` and `createAccount` run in one transaction (`link-account.mjs:302-332`, Source `ba/db/schema.mjs:120-131`).
5. `createUser` goes through `createWithHooks`, which runs every `user.create.before` hook with `(data, endpointContext)`. That's the username plugin's, then **ours**, which sets `image: null` and the generated handle (Source, `ba/db/with-hooks.mjs:7-24`; `src/server/auth/index.ts`).
6. A session is created, the cookie is set, and the browser is redirected to `newUserCallbackURL || callbackURL` (`callback.mjs:171-182`).

So **yes, our create hook runs for Google sign-ups, after `mapProfileToUser`** (Source). The username plugin's hook only validates a username already present, and there's none here (Source, `ba/plugins/username/index.mjs:67-84`). In the hook, `context.path` is `/callback/:id` (`/one-tap/callback` for One Tap, `/callback/:id/oauth-proxy` behind the proxy) (Inferred).

### First name and last name

- Google's `name` is the full name. Ours is the first name, so the default mapping would put "Jan Kowalski" into `name`.
- `mapProfileToUser` overrides it, because its result is spread last (`google.mjs:126-134`): `{ name: profile.given_name ?? "", lastName: profile.family_name ?? null }`. The docs show the same `given_name`/`family_name` example ([OAuth docs](https://www.better-auth.com/docs/concepts/oauth.md)).
- Both can be missing. Google says `given_name` and `family_name` "might be provided when a name claim is present", and `name` "is never guaranteed" ([OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)). Better Auth's `GoogleProfile` types them as always present (Source, `google.d.mts:4-29`), so the `?? ""` / `?? null` fallbacks are needed despite the types.
- `lastName` reaches the row because it's a declared additional field with input allowed (Source, `schema.mjs:120-131`).

### `locale`

- `locale` is `required: true` with `defaultValue: "en"`. On create, a missing value takes the default (Source, `ba/db/schema.mjs:103-105`).
- **Every Google sign-up gets `en` unless we act.** The email form sends `locale` in the body. The Google flow has no body at the callback.
- Options, best first:
  1. **`additionalData: { locale }` on `signIn.social`**, read in our `user.create.before` hook with `getOAuthState()` from `better-auth/api`. The docs show exactly this pattern for a `referredFrom` field, and say client-supplied `additionalData` "must not be trusted" and should be validated ([OAuth docs](https://www.better-auth.com/docs/concepts/oauth.md); Source, `ba/api/state/oauth.mjs:9-15`). For us that's `hasLocale(routing.locales, value)`, falling back to the default. During email-code sign-up, `getOAuthState()` returns `null`, so the same hook serves both (Inferred, `oauth.mjs:3`).
  2. Google's own `locale` claim: a BCP 47 tag, and "might be provided" only ([OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)). Values like `pl-PL` fail our zod validator. The thrown `BAD_REQUEST` turns into an error redirect (Source, `schema.mjs:86-92`, `callback.mjs:163-165`). Not reliable, and it's Google's language, not the one used on our site.
  3. The callback request's `Accept-Language`, read from `context.headers` in the hook. A fallback for One Tap, which has no `additionalData` (Inferred, `one-tap/index.mjs:47-105`).

### Where the browser lands

- The email form opens the next page in the **account's** language (`data.user.locale`). The Google callback is a server redirect to a `callbackURL` chosen before we know which account it is.
- So a returning user whose account says `pl` lands on `/en/...` if they started from the English page (Inferred).
- To keep the email form's behaviour, point `callbackURL` at a small route of ours. It would read the session and redirect to `getPathname({ locale: user.locale, href: next })` (Inferred). Open decision 7.

### Google's picture

- Google puts `picture` in `image` (`google.mjs:131`). Our create hook overwrites it with `null` (`src/server/auth/index.ts`), so **new Google users start with Initials** (Source).
- Two settings would push the picture onto an existing user through `updateUser`: `overrideUserInfoOnSignIn` (`link-account.mjs:279-288`) and `accountLinking.updateUserInfoOnLink` (`link-account.mjs:424-433`). Our `user.update.before` hook throws `Invalid image` when an `image` arrives with a request. So either option would **break those Google sign-ins with an error redirect** (Inferred, `callback.mjs:163-165`). Keep both off.
- Should the picture become the avatar?
  - It's a Google-hosted URL. Showing it would make every visitor's browser fetch from Google. The update hook and `profile-avatars.md` (section on providers) already say a third-party URL in `image` would need copying into our store.
  - The glossary defines a Photo as one "the person uploaded and cropped themselves", and a Google picture is neither.
  - Ignoring it is simplest and needs no change. A later "Use my Google picture" button could fetch it once in a Server Action and save it as a Photo (Inferred). Open decision 3.

## 3. Linking accounts

### Default: a Google sign-in with an existing user's email (Source, `ba/oauth2/link-account.mjs:164-225`)

1. No `accounts` row has this Google `sub`, but a user has the email, so this is a link.
2. Linking happens only when all of these hold (`link-account.mjs:170-172`):
   - the provider is trusted, **or** Google says `email_verified`;
   - **and** the local user has `emailVerified: true`. `accountLinking.requireLocalEmailVerified` defaults to `true` and is deprecated: the check is to become unconditional (Source, `core/types/init-options.d.mts:1106-1124`);
   - **and** `accountLinking.enabled !== false` and `disableImplicitLinking !== true`.
3. Otherwise it's an `account_not_linked` error redirect.
4. When it links, it creates the `accounts` row and signs in. If the local user was unverified and the emails match, it marks them verified (`link-account.mjs:224`).

`trustedProviders` defaults to `[]` (Source, `ba/context/helpers.mjs:156-161`).

**For us:**

- Every email-code user has `emailVerified: true`. New users are created with it (Source, `ba/plugins/email-otp/routes.mjs:383-390`), and an unverified existing user is promoted on their first code sign-in (`routes.mjs:401-406`).
- Google's ID token carries `email_verified` ([OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)).
- So **an existing user who picks Google with the same address is linked silently and signed in** (Inferred from the above).
- The docs: OAuth sign-ins with a matching email are "linked automatically" by default. `trustedProviders` "may increase the risk of account takeover" ([users & accounts](https://www.better-auth.com/docs/concepts/users-accounts.md)).
- **The docs don't mention `requireLocalEmailVerified`.** The source has it, and it's what blocks the pre-registration takeover its comment describes.

### The reverse: a Google user later uses an email code

- `/sign-in/email-otp` finds the user by email.
  - If they're verified (Google said so at sign-up, `link-account.mjs:321-322`), it simply creates a session (Source, `routes.mjs:399-415`).
  - If Google had said `email_verified: false`, the code sign-in runs `revokeUnprovenAccountAccess`. That **deletes the Google `accounts` row and all sessions**, then marks the user verified (Source, `ba/db/revoke-unproven-account-access.mjs:19-56`). The mailbox owner wins, and that's the safe outcome.
- **Email-code users have no `accounts` row at all.** emailOTP's sign-in creates only the user (Source, `routes.mjs:383-390`). That matters for unlinking below.

### Risks

- **Pre-registration takeover:** an attacker registers the victim's email unverified, and the victim's Google identity is later linked into it. This is closed by `requireLocalEmailVerified` (default `true`) and by emailOTP verifying everyone (Source).
- **An email address that changed hands** (a recycled or former Workspace address):
  - The old owner's Google account may still say `email_verified` for an address now owned by one of our users. Auto-linking would let that Google account into the user's account (Inferred).
  - `disableImplicitLinking: true` closes it. Existing users then link Google only from settings while signed in, with `linkSocial` ([users & accounts](https://www.better-auth.com/docs/concepts/users-accounts.md); Source `init-options.d.mts:1096-1105`).
  - The cost: an existing user who clicks "Continue with Google" gets `account_not_linked` and needs a message telling them to sign in with a code first.
- Google itself says the email "could change over time" and isn't a unique ID ([OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)). Better Auth keys the account by `sub` (Source, `google.mjs:57`). It matches by email only when no `sub` match exists (`link-account.mjs:111-157`). So later Google email changes don't break sign-in. Our `users.email` isn't updated, though (Inferred, `overrideUserInfoOnSignIn` off).

### Linking from settings

| Call                                                         | Endpoint               | Guard                                                                                                 | Notes                                                                                                                                                                              |
| ------------------------------------------------------------ | ---------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `authClient.linkSocial({ provider: "google", callbackURL })` | `POST /link-social`    | `sensitiveSessionMiddleware` (Source, `ba/api/routes/account.mjs:135`)                                | Same redirect flow. The email must match unless `allowDifferentEmails` (Source, `link-account.mjs:72`). The session must still be live on return (`link-account.mjs:30-40`).       |
| `authClient.listAccounts()`                                  | `GET /list-accounts`   | session                                                                                               | Returns each row's `id`, `providerId`, `accountId`. An email-only user gets an empty list (Inferred).                                                                              |
| `authClient.unlinkAccount({ accountId })`                    | `POST /unlink-account` | `freshSessionMiddleware`: session created < `freshAge` ago, default 1 day (Source, `account.mjs:277`) | `accountId` is the row's `id` from `listAccounts`, not Google's `sub` (Source `account.mjs:292`; [users & accounts](https://www.better-auth.com/docs/concepts/users-accounts.md)). |

**Quirk:** `/unlink-account` refuses to remove the **last** `accounts` row unless `accountLinking.allowUnlinkingAll: true` (Source, `account.mjs:291`). An email-code user who linked Google has exactly one row, so they couldn't unlink it.

For us, an email code always works without any row. So `allowUnlinkingAll: true` is safe and needed if settings offer "Disconnect Google" (Inferred).

## 4. Google Cloud side

What to set up in the Google Auth Platform (Google Cloud Console):

1. **Project.** Google recommends separate projects for testing and production ([brand verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification)). Suggested: one for development (localhost and ngrok) and one for production.
2. **Branding:**
   - App name, user support email, developer contact; logo optional.
   - Homepage, privacy policy and terms links. These "are required for all external production apps" ([Branding](https://support.google.com/cloud/answer/15549049)). We have `/[locale]/legal/privacy`; it needs a line on the Google data we receive.
   - **Authorized domains** "must be registered … before you add related URLs" (redirect URIs, origins, links), as top private domains. Verifying them in Search Console is needed only for brand verification ([Branding](https://support.google.com/cloud/answer/15549049)).
3. **Audience:**
   - User type **External**.
   - Publishing status **Testing**, or **In production**.
   - In Testing, apps requesting only `openid`, `userinfo.email` and `userinfo.profile` are exempt: "your users do not need to be in the trusted user list". They also see no warning and have no 7-day expiry ([Manage App Audience](https://support.google.com/cloud/answer/15549945)).
   - So the dev project can stay in Testing. Production should be published, which needs no verification for these scopes (same page).
4. **Data access (scopes):** `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`. These are non-sensitive, and "the default scopes … are sufficient for authentication" ([GIS setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)).
5. **Clients → Create client → Web application** ([web-server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server)):
   - **Authorized redirect URIs:** the callback URL from section 1, exactly.
   - **Authorized JavaScript origins:** not needed for the redirect flow. One Tap needs them, and for localhost both `http://localhost` and `http://localhost:3000` ([GIS setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)).
   - Rules: HTTPS except localhost, no raw IPs, a TLD on the public suffix list, no fragment, no userinfo, no path traversal, and **no `*` wildcards** ([web-server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server); [OAuth clients](https://support.google.com/cloud/answer/15549257)).
   - Changes take "5 minutes to a few hours" to apply ([OAuth clients](https://support.google.com/cloud/answer/15549257)).
   - The **client secret is shown once**. After that only its last four characters show. Rotate by adding a second secret, then disabling the old one ([OAuth clients](https://support.google.com/cloud/answer/15549257)).
   - Clients unused for six months are deleted automatically, with an email 30 days before ([OAuth clients](https://support.google.com/cloud/answer/15549257)). That matters for a dev client.
6. **Brand verification (optional):**
   - "Without verification, only your application domain will be visible to users". Name and logo appear only after it ([Branding](https://support.google.com/cloud/answer/15549049)).
   - It's needed when an External, published app wants to show a name or logo ([brand verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification)).
   - The automated check "usually completes in a few minutes", and a manual one takes 2-3 business days (same page).
   - A search snippet of Google's guidance said "Sign in with Google only" apps must submit. The fetched page only gives the External + published + name/logo criteria. **Not confirmed** beyond that.

**Not confirmed:**

- Whether the Console refuses an ngrok redirect URI in a Testing project whose authorized domains don't list it.
- `ngrok-free.app` is a public suffix, so the top private domain would be `<name>.ngrok-free.app` (Inferred).

## 5. Our URLs

| Where             | `NEXT_PUBLIC_ORIGIN` (= `baseURL`)               | Redirect URI to register                                                    |
| ----------------- | ------------------------------------------------ | --------------------------------------------------------------------------- |
| Local             | `http://localhost:3000`                          | `http://localhost:3000/api/auth/callback/google` (dev client)               |
| Local with ngrok  | `NGROK_URL`                                      | `https://<dev-domain>.ngrok-free.app/api/auth/callback/google` (dev client) |
| Vercel production | `https://${VERCEL_PROJECT_PRODUCTION_URL}`       | `https://<production host>/api/auth/callback/google` (prod client)          |
| Vercel preview    | `https://${VERCEL_URL}`, **new each deployment** | not registrable                                                             |

(`src/server/env.ts`; [Vercel system env vars](https://vercel.com/docs/environment-variables/system-environment-variables).)

### localhost and ngrok

- With `NGROK_URL` set, `baseURL` is the ngrok origin. So the `redirect_uri` is ngrok's even when the page was opened on `http://localhost:3000`.
- The signed `state` cookie would then be on `localhost`, the callback on ngrok, and it fails with `state_security_mismatch` (Inferred, `sign-in.mjs:231`, `state.mjs:133-139`). **Test Google sign-in on the origin that is `baseURL`.**
- ngrok's free dev domain "doesn't change when you restart the agent", so it can be registered once ([ngrok free plan](https://ngrok.com/docs/pricing-limits/free-plan-limits)).
- ngrok's browser interstitial appears on browser GETs until clicked through, then a cookie hides it for 7 days (same page). The first Google round trip may stop on it (Inferred).

### Vercel previews

- Google allows no wildcards, and `VERCEL_URL` changes with every deployment. `VERCEL_BRANCH_URL` is stable per branch, but each branch would still need registering ([Vercel](https://vercel.com/docs/environment-variables/system-environment-variables); [OAuth clients](https://support.google.com/cloud/answer/15549257)).
- Two ways out:
  1. **No Google on previews.** Show the button only when the environment isn't a preview. Email codes still work there. Simplest, no shared secrets.
  2. **`oAuthProxy`** (below).

### `oAuthProxy` in 1.7.30 (Source, `ba/plugins/oauth-proxy/index.mjs`, `utils.mjs`; [OAuth Proxy](https://www.better-auth.com/docs/plugins/oauth-proxy.md))

1. **On the preview**, a before hook on `/sign-in/social` and `/link-social` does two things (`index.mjs:200-217`):
   - It points `ctx.context.baseURL` at `productionURL + /api/auth`, so the `redirect_uri` is production's.
   - It rewrites `callbackURL` to `<preview>/api/auth/callback/google/oauth-proxy?callbackURL=<original>`.
     An after hook then encrypts the preview's stored state into the `state` parameter sent to Google (`index.mjs:324-374`).
2. **Google redirects to production.** Production's before hook on `/callback/:id` decrypts that package and exchanges the code. It then redirects to the preview with an encrypted `profile` (user info **and tokens**) in the query (`index.mjs:218-322`). Nothing is written on production.
3. **The preview's `/callback/google/oauth-proxy`:**
   - checks `callbackURL` against its own `trustedOrigins` (`index.mjs:75`);
   - rejects payloads older than `maxAge` (60 s);
   - restores its own state from its Redis, skipping the cookie check (`index.mjs:47-56`, `107-113`);
   - then runs the same `handleOAuthUserInfo`. So our hooks and linking rules apply unchanged (`index.mjs:125-154`).

What it requires of us:

- **The plugin on production and on every preview**, with the same `productionURL` (`https://${VERCEL_PROJECT_PRODUCTION_URL}`) and the same `secret`.
  - Without `secret`, keys come from `BETTER_AUTH_SECRET`, so production and previews would then need the same one (`index.mjs:70`).
  - The proxy does nothing unless `productionURL` is set. It falls back to `BETTER_AUTH_URL`, which we don't set, then to the request's own `baseURL`, which on a preview is the preview (Source, `utils.mjs:46-53`).
- **The same Google client on previews.** A preview builds the Google URL with its own `clientId` and needs `clientSecret` present (`google.mjs:59`). So previews need production's `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` (Inferred).
- **`trustedOrigins`:**
  - The docs say to add every preview and localhost origin.
  - In the source, the preview's own origin (its `baseURL`) is what's checked, and it's trusted by default (Source, `ba/context/helpers.mjs:76-77`).
  - Production's callback hook redirects to the encrypted `callbackURL` without an origin check (`index.mjs:288-321`).
  - So our current `trustedOrigins` would do (Inferred; docs say more).
- **The warning:** "Anyone holding this secret can assert provider identities through the proxy." Keep it from previews running untrusted code ([OAuth Proxy](https://www.better-auth.com/docs/plugins/oauth-proxy.md)). Production also mounts the completion endpoint (`index.mjs:197`). Someone with the secret and a state started on production could sign in to production as any email (Inferred). Every preview deployment's environment holds that secret.
- **Upgrades must be coordinated:** "mixed versions cannot exchange proxy packages" ([OAuth Proxy](https://www.better-auth.com/docs/plugins/oauth-proxy.md)).
- **Not confirmed:** whether Vercel's preview Deployment Protection interferes with the final redirect. It's a normal browser navigation, so the Vercel login cookie should apply (Inferred). Separately, Vercel notes `VERCEL_URL` "cannot be used in conjunction with Standard Deployment Protection" ([Vercel](https://vercel.com/docs/environment-variables/system-environment-variables)). That affects our `env.ts` regardless of Google.

## 6. One Tap and FedCM

**Better Auth's `oneTap` plugin** (Source, `ba/plugins/one-tap/index.mjs`, `client.mjs`; [One Tap](https://www.better-auth.com/docs/plugins/one-tap.md)):

- `POST /one-tap/callback` verifies the ID token against Google's keys and our `clientId`. It then runs the same `handleOAuthUserInfo` (`index.mjs:47-114`). Same hooks and linking. **No `additionalData`**, so `locale` needs the header fallback (section 2).
- The client `authClient.oneTap()` **injects `https://accounts.google.com/gsi/client`** into the page (Source, `client.mjs:173-193`).
  - It needs authorized JavaScript origins.
  - It needs HTTPS: "Google One Tap can only be displayed in HTTPS domains" ([GIS setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)).
  - It needs CSP entries if we ever set `script-src`, `frame-src`, `connect-src` or `style-src`. Our CSP sets none of those (`next.config.ts`).
  - Our `Referrer-Policy: strict-origin-when-cross-origin` is what Google recommends (same page).
- On sign-out it calls `navigator.credentials.preventSilentAccess()` when FedCM is present (Source, `client.mjs:17-24`).

**FedCM:**

- Google's library moves One Tap to the browser's FedCM API "through backward compatible updates". The docs say FedCM there "cannot be disabled" ([FedCM migration](https://developers.google.com/identity/gsi/web/guides/fedcm-migration); [One Tap](https://www.better-auth.com/docs/plugins/one-tap.md)).
- Under FedCM, One Tap shows the top-level authorized domain, not the app name ([GIS setup](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid)).
- I couldn't find a dated end of the non-FedCM path for One Tap. **Not confirmed.**

**Consent:**

- The redirect flow loads nothing from Google on our pages. It's a top-level navigation to Google, and the only cookie we set is Better Auth's own `state` (Inferred).
- One Tap in prompt mode loads Google's script and contacts Google on page view, before anyone clicks.
- `docs/research/consent-and-analytics.md` holds Google Analytics back until consent. One Tap would need the same thinking: load it only on the sign-in page, or only after consent. That's a legal call, **not settled here**.

**Worth it?** Later. It saves a click for people already signed in to Google. It adds a third-party script, CSP and consent questions, and a second sign-in path to test.

## 7. Button and branding ([Sign in with Google branding guidelines](https://developers.google.com/identity/branding-guidelines))

- **Wording:** "Sign in with Google", "Sign up with Google" or "Continue with Google". Localization "is permitted and encouraged". The text must make clear people sign in to _our_ app with Google, not create a Google account.
  - Google gives no Polish strings. Ours would be our own, e.g. "Kontynuuj z Google". **Not confirmed** against Google's own rendered Polish button; that needs the GSI script with `locale: "pl"` to check.
  - "Continue with Google" fits us best, because Google also creates accounts here.
- **Logo:**
  - The standard multicolour "G" on white.
  - No changes to its size or colour, no monochrome version, no home-made icon, no stretching.
  - Pre-approved PNG/SVG buttons come in Light, Dark and Neutral themes, rectangular or pill: `signin-assets.zip`.
- **Type and spacing:**
  - Google Sans Medium 14/20.
  - Light theme: fill `#FFFFFF`, 1px stroke `#747775`, text `#1F1F1F`. Dark theme: `#131314`, `#8E918F`, `#E3E3E3`.
  - Web padding 12px | G | 10px | text | 12px.
- **Google's rendered button is "strongly recommended"**, a custom one is the fallback. The rendered one needs the GSI script (section 6), so a custom button is the consent-free choice (Inferred).
- **Equal prominence** with other third-party options. Ours is the only one, so it can sit beside the email form.
- Translated text goes in `SignInForm` keys in `en.json` / `pl.json`, like the rest of the form (AGENTS.md).

## 8. Deleting an account and signing out

- **Code-confirmed deletion still works for a Google-only user.** `sendDeletionCode` emails a sign-in code to `session.user.email`. `deleteAccountWithCode` signs in with it and deletes (`src/server/auth/actions.ts`).
  - A Google user has that email, and is verified, so the sign-in just makes a session (Source, `routes.mjs:399-415`).
  - If they were unverified, the code sign-in first strips the Google link (section 3), and deletion still goes ahead (Inferred).
  - It fails only for someone who can't receive mail at their Google address any more (Inferred).
- **What's deleted:** `deleteUser` removes the user and their `accounts` rows in a transaction (see `account-deletion.md`, section 4). The FK is also `onDelete: "cascade"` (`auth-schema.ts`).
- **Google tokens are not revoked.** Neither package calls a provider's `revokeToken` anywhere (Source: grep over `ba/` and `core/`).
  - Without `accessType: "offline"` Google issues no refresh token ([web-server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server)). The access token is short-lived (Not confirmed: lifetime not read on the page).
  - The app stays in the person's Google "third-party access" list until they remove it (Inferred).
  - Revoking means POSTing a token to `https://oauth2.googleapis.com/revoke` ([web-server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server)) from `beforeDelete`, while the `accounts` row still exists. That needs a stored token.
- **Do we need tokens at all?** No. We only need identity, which is the `sub` (`accountId`) and the email.
  - Better Auth always writes `accessToken`, `idToken`, expiry and `scope` into `accounts`, on create, link and each sign-in (Source, `link-account.mjs:192-203`, `245-266`, `305-315`).
  - We can null them in `databaseHooks.account.create.before` and `account.update.before`. `createAccount`, `linkAccount` and `updateAccount` all go through the hooks (Source, `ba/db/internal-adapter.mjs:218-224`, `674-680`, `775-780`). Inferred that nothing else in our flows reads them back. `/get-access-token` would then return nothing.
  - `account.updateAccountOnSignIn: false` stops the refresh on sign-in, but not the first write (Source, `link-account.mjs:244-256`).
  - Trade-off: no tokens, no revocation on deletion. Open decision 5.
- **Sign-out** ends only our session. The Google session in the browser is Google's, and the redirect flow has nothing to clear. One Tap's client clears FedCM auto-sign-in (section 6).

## 9. Env and secrets

Add to `src/server/env.ts`:

| Variable                       | Schema                                             | Why                                                                                                                                               |
| ------------------------------ | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GOOGLE_CLIENT_ID`             | `sharedEnvSchema` (optional on previews if hidden) | Server only for the redirect flow. Client IDs end in `.apps.googleusercontent.com` (Inferred from Google's examples, not checked against a spec). |
| `GOOGLE_CLIENT_SECRET`         | `sharedEnvSchema`, as above                        | Server only. Never `NEXT_PUBLIC_`, and never in `createPublicEnv`, whose comment already says so.                                                 |
| `OAUTH_PROXY_SECRET`           | `vercelEnvSchema`, only with `oAuthProxy`          | Shared by production and previews ([OAuth Proxy](https://www.better-auth.com/docs/plugins/oauth-proxy.md)).                                       |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | only with One Tap                                  | The client plugin needs it in the browser (Source, `one-tap/client.mjs:61-62`).                                                                   |

Development and production get different values from the two Google projects.

**`BETTER_AUTH_SECRET`:**

- It signs the `state` cookie (Source, `ba/state.mjs:76`).
- It would key `encryptOAuthTokens`, which uses `secretConfig` (Source, `ba/oauth2/utils.mjs:10-27`).
- Rotation uses `BETTER_AUTH_SECRETS=2:new,1:old`, so old data still decrypts. Pending OAuth sign-ins must be restarted across such a change ([options](https://www.better-auth.com/docs/reference/options.md)).

**`encryptOAuthTokens`:**

- It exists (default `false`, Source `core/types/init-options.d.mts:1170-1185`; [options](https://www.better-auth.com/docs/reference/options.md)). The [users & accounts](https://www.better-auth.com/docs/concepts/users-accounts.md) page instead says Better Auth doesn't encrypt and to use an `account.create.before` hook. **The source wins: the option exists.**
- It encrypts only `accessToken` and `refreshToken`. The `idToken` is stored as is (Source, `link-account.mjs:197-199`).
- Moot if we don't store tokens.

## 10. Other things that bite

- **Rate limits:** `/sign-in/*` (so `/sign-in/social`) is a built-in special rule: 3 requests per 10 s per IP, in production, stored in Redis. `/callback/google` falls under the default 100 per 10 s (Source, `ba/api/rate-limiter/index.mjs:305-311`, `ba/context/create-context.mjs:173-176`).
  - Several people behind one NAT clicking Google within 10 s will see 429s (Inferred).
  - `rateLimit.customRules` can raise it.
- **`trustedOrigins`:** `callbackURL`, `newUserCallbackURL` and `errorCallbackURL` must be trusted or relative (Source, `origin-check.mjs:48-69`). Relative, locale-prefixed paths avoid the question.
- **Error page:** without `errorCallbackURL`, users land on Better Auth's built-in `/api/auth/error` page in English (Source, `callback.mjs:35`). Codes to translate include:
  - `account_not_linked`, `signup_disabled`, `state_mismatch`, `email_not_found`;
  - `access_denied` (from Google, when the person cancels: the callback forwards Google's `error`, `callback.mjs:87`).
- **Cookies in development:** `useSecureCookies: false` also makes the `state` cookie non-Secure, without the `__Secure-` prefix. That's what makes Safari on `http://localhost` work. Over ngrok's https it's merely unflagged (Source, `ba/cookies/index.mjs:23-35`).
  - The cookie is SameSite=Lax, so it's sent on Google's top-level GET back to us.
  - Safari's tracking prevention doesn't apply to first-party cookies on a top-level redirect (Inferred).
- **The sign-in modal:** `@modal/(.)sign-in` is an intercepted route. Google sign-in leaves the page entirely, so a modal opened over a page loses that page's state (Inferred).
- **Endpoints that exist once any provider is configured:** `/link-social`, `/unlink-account`, `/list-accounts`, `/get-access-token`, `/refresh-token`, `/account-info` (Source, `account.mjs:24-548`).
  - They're session-scoped. If unused, `disabledPaths` can close them over HTTP, as we already do for `/delete-user`.
- **`/sign-in/social` with `idToken`** is open by default. It accepts a Google ID token issued to our client ID and verifies issuer, audience, signature and age (Source, `sign-in.mjs:155-221`, `google.mjs:21-42`). `disableIdTokenSignIn: true` closes it if only the redirect flow is offered.
- **Next.js:** the existing catch-all `src/app/api/auth/[...all]/route.ts` already serves `/callback/google`. Nothing Next-specific changes for the redirect flow (Inferred).
