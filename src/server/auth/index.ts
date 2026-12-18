import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getOAuthState } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { emailOTP, username } from "better-auth/plugins";
import { after } from "next/server";
import * as z from "zod";
import { localeOrDefault, routing } from "@/i18n/routing";
import { canonicalEmail, EMAIL_SPELLING_TAKEN } from "@/lib/canonical-email";
import { HANDLE_MAX_LENGTH, HANDLE_MIN_LENGTH } from "@/lib/handle-rules";
import { deletePhotos } from "@/server/auth/avatar-photos";
import { isAllowedHandle } from "@/server/auth/handle-check";
import { mailboxTaken } from "@/server/auth/mailbox-taken";
import { secondaryStorage } from "@/server/auth/secondary-storage";
import { sessionLocation } from "@/server/auth/session-location";
import { forgetGoogleSignIn } from "@/server/auth/sign-in-methods";
import { generateUsername } from "@/server/auth/username";
import { db } from "@/server/db";
import * as schema from "@/server/db/auth-schema";
import { sendCodeEmail } from "@/server/email/code-email";
import { trustedOrigins } from "@/server/trusted-origins";

/** Drops the cached Google check when Google is linked or unlinked: from the callback, settings or a sign-up */
async function onGoogleAccountChange(account: {
  providerId: string;
  userId: string;
}) {
  if (account.providerId === "google") forgetGoogleSignIn(account.userId);
}

/**
 * What a browser may send in the body of the two HTTP paths that write to a user. Everything else about a user (names,
 * handle, avatar) changes only through our Server Actions, which check what they set, so a field added later is
 * closed here until it's listed. `/update-user` is open for the language switcher, `/sign-in/email-otp` signs up
 */
const httpBodyKeys: Record<string, string[] | undefined> = {
  "/update-user": ["locale"],
  "/sign-in/email-otp": ["email", "otp", "locale"],
};

/** Whether the server has Google's credentials. Without them there's no Google sign-in, as on Vercel previews */
const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } =
  process.env;
const google = clientId && clientSecret ? { clientId, clientSecret } : null;
export const googleSignInEnabled = google !== null;

export const auth = betterAuth({
  baseURL: process.env.NEXT_PUBLIC_ORIGIN,
  trustedOrigins,
  // Signing in with a username needs a password, and accounts here have none.
  // Deleting goes through the settings dialog's Server Actions, which ask for a code first (src/server/auth/actions.ts).
  // So does changing the email address, whose actions also say when the new address is taken
  // (src/server/auth/email-change.ts). Listing sessions, unlinking and using up a code Better Auth guards only with
  // the session's age, which `freshAge: 0` below turns off, so they're for our server alone too.
  // These paths only close the HTTP routes: `auth.api` calls skip them
  disabledPaths: [
    "/sign-in/username",
    "/delete-user",
    "/delete-user/callback",
    "/email-otp/request-email-change",
    "/email-otp/change-email",
    "/email-otp/verify-email",
    "/list-sessions",
    "/unlink-account",
  ],
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
    transaction: true,
    usePlural: true,
  }),
  advanced: {
    backgroundTasks: { handler: after },
    database: { generateId: "uuid", joins: true },
    // By default an https `baseURL` (ngrok) makes cookies `Secure`, which Safari refuses on http://localhost
    useSecureCookies:
      process.env.NODE_ENV === "development" ? false : undefined,
  },
  secondaryStorage,
  hooks: {
    // The sign-in form asks for sign-in codes only. Any other type, like the current address's code for changing
    // the email address, our Server Actions make and check themselves: asked for here, it would replace one already
    // sent, and checked here, it could be guessed at without the session
    before: createAuthMiddleware(async (ctx) => {
      if (
        (ctx.path === "/email-otp/send-verification-otp" ||
          ctx.path === "/email-otp/check-verification-otp") &&
        ctx.body?.type !== "sign-in"
      ) {
        throw new APIError("BAD_REQUEST", { message: "Invalid OTP type" });
      }

      // Over HTTP only: our own `auth.api` calls come with no request
      const allowed = httpBodyKeys[ctx.path];
      if (
        allowed &&
        ctx.request &&
        Object.keys(ctx.body ?? {}).some((key) => !allowed.includes(key))
      ) {
        throw new APIError("BAD_REQUEST", { message: "Invalid body" });
      }
    }),
  },
  databaseHooks: {
    user: {
      create: {
        // Runs after the username plugin's own hook, which then has nothing to check. So the handle is valid and free here.
        // Google signs up with its picture as `image`; new accounts start with none, as only our Server Actions set it
        before: async (user) => ({
          data: {
            ...user,
            image: null,
            username: await generateUsername(),
            emailCanonical: canonicalEmail(user.email),
          },
        }),
      },
      update: {
        before: async (user) => {
          // A changed email address, from src/server/auth/email-change.ts, which checked its mailbox is free
          if (typeof user.email === "string") {
            return {
              data: { ...user, emailCanonical: canonicalEmail(user.email) },
            };
          }
        },
      },
    },
    // Where each session signed in from, for the Account tab's list of sessions. Read once, at sign-in
    session: {
      create: {
        // Better Auth merges `data` into the session
        before: async (_, context) => ({
          data: sessionLocation(context?.headers ?? context?.request?.headers),
        }),
      },
    },
    // Linking and unlinking Google, from the callback, settings or a sign-up, so the Sign-in methods row shows it at once
    account: {
      create: { after: onGoogleAccountChange },
      delete: { after: onGoogleAccountChange },
    },
  },
  user: {
    // One account per mailbox: a new account whose address reaches the same mailbox as one that has an account,
    // like a Gmail address with other dots, is refused, from an email code or Google alike.
    // We don't sign them in to the other account: see docs/adr/0006-gmail-addresses-compared-canonically.md
    validateUserInfo: async ({ user, source }) => {
      if (source.action !== "create-user" || typeof user.email !== "string") {
        return;
      }
      if (await mailboxTaken(user.email))
        return { error: EMAIL_SPELLING_TAKEN };
    },
    // Deletes the user, their sign-in records and sessions. Our tables with a user ID delete with it (`onDelete: "cascade"`)
    deleteUser: {
      enabled: true,
      // Photos are files, not rows, so they go here, in the background like Better Auth's own tasks
      afterDelete: async (user) => after(deletePhotos(user.id)),
    },
    additionalFields: {
      // The mailbox the email address reaches, for telling apart accounts only: see src/lib/canonical-email.ts.
      // Set by the hooks above, never from input
      emailCanonical: {
        type: "string",
        required: false,
        input: false,
        unique: true,
        returned: false,
      },
      // Better Auth's own `name` holds the first name. Empty until the person fills it in
      lastName: { type: "string", required: false },
      // The language of the page the sign-up started on, for new users only: the sign-in form sends it with
      // `signIn.emailOtp({ email, otp, locale })`, and Google's `mapProfileToUser` below reads it back from the OAuth state.
      // After sign-in, the next page opens in `user.locale`
      locale: {
        type: [...routing.locales],
        required: true,
        defaultValue: routing.defaultLocale,
        // Better Auth doesn't check the value against `type`
        validator: { input: z.enum(routing.locales) },
      },
    },
  },
  session: {
    // Off: a code from the inbox, not how long ago the session signed in, is what deleting the account and
    // disconnecting Google ask for (docs/adr/0007-a-code-gates-sensitive-settings-actions.md)
    freshAge: 0,
    // Set by the `session.create` hook above, from Vercel's headers. Sessions live in Upstash only, so no columns
    additionalFields: {
      city: { type: "string", required: false, input: false },
      country: { type: "string", required: false, input: false },
    },
  },
  account: {
    accountLinking: {
      // Google with the email of an existing account signs in to it, linking Google, as Better Auth does by default.
      // Safe from someone signing up with another's email first: every account here proved its email with a code.
      // An email address that changed owners stays a risk; `disableImplicitLinking: true` would close it, and
      // make existing users connect Google from settings instead (docs/research/google-sign-in.md, section 3)
      //
      // Disconnecting Google may leave an account no linked sign-in method, which Better Auth refuses by default.
      // Every account can still sign in with an email code, which needs none
      allowUnlinkingAll: true,
    },
  },
  // Offered only where the server has the credentials, so not on Vercel previews, whose URLs Google can't allow
  socialProviders: google
    ? {
        google: {
          ...google,
          // Google's account picker every time, so people with several accounts choose one
          prompt: "select_account",
          // For a new user. `name` is the first name. Google may leave either out, and then it stays empty, as for an email sign-up
          mapProfileToUser: async (profile) => ({
            name: profile.given_name ?? "",
            lastName: profile.family_name ?? null,
            // The page's language, which the button sends as `additionalData`, not Google's own `locale` (like `pl-PL`).
            // The browser sent it, so it's checked
            locale: z
              .enum(routing.locales)
              .catch(routing.defaultLocale)
              .parse((await getOAuthState())?.locale),
          }),
        },
      }
    : {},
  // Errors Better Auth can't send to the page that asked, like an expired Google sign-in: the sign-in page explains them
  onAPIError: { errorURL: "/sign-in" },
  plugins: [
    // A unique handle, lowercase, to find friends by. Set at sign-up by `generateUsername`.
    // No displayUsername: handles are lowercase, so there's no casing to keep
    username({
      displayUsername: false,
      minUsernameLength: HANDLE_MIN_LENGTH,
      maxUsernameLength: HANDLE_MAX_LENGTH,
      // Reserved and rude handles too, on saves and availability checks. After lowercasing, so it sees what's stored
      usernameValidator: isAllowedHandle,
      validationOrder: { username: "post-normalization" },
    }),
    emailOTP({
      storeOTP: "encrypted",
      expiresIn: 5 * 60, // Also stated in the email
      // Per IP and route, for sending codes and entering them alike, over HTTP and in production only. Up from 3,
      // so people on a shared network don't run out as easily
      rateLimit: { window: 60, max: 5 },

      // Changing the email address takes a code from the current address, then one from the pending email address.
      // Started only by our Server Actions (src/server/auth/email-change.ts): the HTTP paths are disabled above
      changeEmail: { enabled: true, verifyCurrentEmail: true },

      sendVerificationOTP: async ({ email, otp, type }, ctx) => {
        // A code to the pending email address, in the account's language: the session's user is the one changing it
        if (type === "change-email") {
          // Better Auth skips addresses with an account, but not another spelling of one, like a Gmail address with
          // other dots: that inbox is someone else's. requestEmailChange then says it's taken
          if (await mailboxTaken(email, ctx?.context.session?.user.id)) return;
          await sendCodeEmail({
            to: email,
            code: otp,
            locale: localeOrDefault(ctx?.context.session?.user.locale),
            purpose: "pending-email-address",
          });
          return;
        }
        // The plugin also has codes for passwords and verifying emails, which we don't send from here
        if (type !== "sign-in") return;

        // Set by the sign-in form: `emailOtp.sendVerificationOtp({ email, type: "sign-in" }, { headers: { "Accept-Language": locale } })`
        await sendCodeEmail({
          to: email,
          code: otp,
          locale: localeOrDefault(ctx?.headers?.get("accept-language")),
          purpose: "sign-in",
        });
      },
    }),

    nextCookies(), // Must stay last
  ],
});
