import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getOAuthState } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { emailOTP, username } from "better-auth/plugins";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import * as z from "zod";
import { localeOrDefault, routing } from "@/i18n/routing";
import { canonicalEmail, EMAIL_SPELLING_TAKEN } from "@/lib/canonical-email";
import { emailAddress } from "@/lib/email-address";
import { HANDLE_MAX_LENGTH, HANDLE_MIN_LENGTH } from "@/lib/handle-rules";
import { deletePhotos } from "@/server/auth/avatar-photos";
import { tooManySignInCodes } from "@/server/auth/code-limit";
import { isAllowedHandle } from "@/server/auth/handle-check";
import { mailboxTaken } from "@/server/auth/mailbox-taken";
import { secondaryStorage } from "@/server/auth/secondary-storage";
import { sessionLocation } from "@/server/auth/session-location";
import { generateUsername } from "@/server/auth/username";
import { db } from "@/server/db";
import * as schema from "@/server/db/auth-schema";
import { sendCodeEmail } from "@/server/email/code-email";
import { trustedOrigins } from "@/server/trusted-origins";

/**
 * The only Better Auth paths open over HTTP: what the browser and src/proxy.ts call. Any other answers 404, so one a
 * plugin or an upgrade adds stays closed until it's listed. Our Server Actions call the rest through `auth.api`, which
 * this doesn't touch, and ask first for what Better Auth doesn't, like a code before deleting the account
 * (docs/adr/0007-a-code-gates-sensitive-settings-actions.md)
 */
const httpPaths = new Set([
  "/get-session",
  "/email-otp/send-verification-otp",
  "/sign-in/email-otp",
  "/sign-in/social",
  "/link-social",
  "/callback/:id",
  "/is-username-available",
  "/update-user",
]);

/**
 * What a browser may send in the body of the two HTTP paths that write to a user, so a field added later is closed
 * until it's listed. The profile isn't: it changes only through our Server Actions, which render the page again.
 * `/update-user` saves the language (src/lib/save-locale.ts), `/sign-in/email-otp` signs up
 */
const httpBodyKeys: Record<string, string[] | undefined> = {
  "/update-user": ["locale"],
  "/sign-in/email-otp": ["email", "otp", "locale"],
};

/**
 * The tag on the cached signed-in user (current-user.ts), cleared by whatever changes the user: the hook below, or
 * `updateTag` in a Server Action. `refresh()` alone keeps cached data, and development would then serve the old user
 * to the next page load (node_modules/next/dist/docs/app/api-reference/functions/refresh.md)
 */
export const CURRENT_USER_TAG = "current-user";

/**
 * What a saved profile field must be, however it's saved. Parsing drops any other field. `name` is the first name.
 * The username plugin checks handles itself, but lets through one that isn't text
 */
export const profileFields = z
  .object({
    name: z.string().trim().min(1).max(100),
    lastName: z.string().trim().max(100),
    username: z.string(),
  })
  .partial();

/** Whether the server has Google's credentials. Without them there's no Google sign-in, as on Vercel previews */
const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } =
  process.env;
export const googleSignInEnabled = Boolean(clientId && clientSecret);

export const auth = betterAuth({
  baseURL: process.env.NEXT_PUBLIC_ORIGIN,
  trustedOrigins,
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
    before: createAuthMiddleware(async (ctx) => {
      // Our own `auth.api` calls come with no request
      if (ctx.request && !httpPaths.has(ctx.path)) {
        throw new APIError("NOT_FOUND");
      }

      // The sign-in form asks for sign-in codes only. Any other type, like the current address's code for changing
      // the email address, our Server Actions make themselves: asked for here, it would replace one already sent
      if (ctx.path === "/email-otp/send-verification-otp") {
        if (ctx.body?.type !== "sign-in") {
          throw new APIError("BAD_REQUEST", { message: "Invalid OTP type" });
        }
        // Hooks run before Better Auth checks the body
        const email = emailAddress.safeParse(ctx.body.email);
        if (!email.success) {
          throw new APIError("BAD_REQUEST", { message: "Invalid email" });
        }
        // Here, and not in `sendVerificationOTP`, which runs once the new code has replaced the last one
        if (await tooManySignInCodes(email.data)) {
          throw new APIError("TOO_MANY_REQUESTS", {
            message: "Too many codes",
          });
        }
      }

      const allowed = httpBodyKeys[ctx.path];
      if (
        allowed &&
        ctx.request &&
        Object.keys(ctx.body ?? {}).some((key) => !allowed.includes(key))
      ) {
        throw new APIError("BAD_REQUEST", { message: "Invalid body" });
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      // Server Actions clear it themselves, with `updateTag`, which Next allows only there
      if (ctx.request && ctx.path === "/update-user") {
        revalidateTag(CURRENT_USER_TAG, { expire: 0 });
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
          const profile = profileFields.safeParse(user);
          if (!profile.success) {
            throw new APIError("BAD_REQUEST", { message: "Invalid profile" });
          }
          const data = { ...user, ...profile.data };
          // A changed email address, from src/server/auth/email-change.ts, which checked its mailbox is free
          if (typeof user.email === "string") {
            return {
              data: { ...data, emailCanonical: canonicalEmail(user.email) },
            };
          }
          return { data };
        },
      },
    },
    // Where each session signed in from, for the list of devices in settings. Read once, at sign-in
    session: {
      create: {
        // Better Auth merges `data` into the session
        before: async (_, context) => ({
          data: sessionLocation(context?.headers ?? context?.request?.headers),
        }),
      },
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
    // Off: a code from the inbox, not how long ago the session signed in, is what deleting the account asks for, and
    // disconnecting Google needs neither (docs/adr/0007-a-code-gates-sensitive-settings-actions.md)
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
  socialProviders: {
    google: {
      enabled: googleSignInEnabled,
      clientId: clientId ?? "",
      clientSecret,
      // Google's account picker every time, so people with several accounts choose one
      prompt: "select_account",
      // For a new user. `name` is the first name. Google may leave either out, and then it stays empty, as for an email sign-up
      mapProfileToUser: async (profile) => ({
        name: profile.given_name ?? "",
        lastName: profile.family_name ?? null,
        // The page's language, which the button sends as `additionalData`, not Google's own `locale` (like `pl-PL`).
        // The browser sent it, so it's checked
        locale: localeOrDefault((await getOAuthState())?.locale),
      }),
    },
  },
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
      // so people on a shared network don't run out as easily. Codes are counted per mailbox too, in `hooks.before`
      rateLimit: { window: 60, max: 5 },

      // Changing the email address takes a code from the current address, then one from the pending email address.
      // Started only by our Server Actions (src/server/auth/email-change.ts): the HTTP paths are closed above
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
