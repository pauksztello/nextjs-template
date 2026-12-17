import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { emailOTP, username } from "better-auth/plugins";
import { after } from "next/server";
import { hasLocale } from "next-intl";
import * as z from "zod";
import { routing } from "@/i18n/routing";
import { glyphSeedFrom } from "@/lib/glyph";
import { HANDLE_MAX_LENGTH, HANDLE_MIN_LENGTH } from "@/lib/handle-rules";
import { isAllowedHandle } from "@/server/auth/handle-check";
import { secondaryStorage } from "@/server/auth/secondary-storage";
import { generateUsername } from "@/server/auth/username";
import { db } from "@/server/db";
import * as schema from "@/server/db/auth-schema";
import { sendCodeEmail } from "@/server/email/code-email";
import { trustedOrigins } from "@/server/trusted-origins";

export const auth = betterAuth({
  baseURL: process.env.NEXT_PUBLIC_ORIGIN,
  trustedOrigins,
  // Signing in with a username needs a password, and accounts here have none.
  // Deleting goes through the settings dialog's Server Actions, which ask for a code first (src/server/auth/actions.ts).
  // These paths only close the HTTP routes: `auth.api` calls skip them
  disabledPaths: ["/sign-in/username", "/delete-user", "/delete-user/callback"],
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
  databaseHooks: {
    user: {
      create: {
        // Runs after the username plugin's own hook, which then has nothing to check. So the handle is valid and free here
        before: async (user) => ({
          data: { ...user, username: await generateUsername() },
        }),
      },
      update: {
        // `/update-user` stays open for the language switcher and takes any `image`, so only no avatar or a glyph gets through.
        // Photos in our bucket join them once uploads exist (docs/adr/0002-store-photos-in-tigris.md)
        before: async (user) => {
          if (
            user.image === undefined ||
            user.image === null ||
            glyphSeedFrom(user.image)
          ) {
            return;
          }
          throw new APIError("BAD_REQUEST", { message: "Invalid image" });
        },
      },
    },
  },
  user: {
    // Deletes the user, their sign-in records and sessions. Our tables with a user ID delete with it (`onDelete: "cascade"`)
    deleteUser: { enabled: true },
    additionalFields: {
      // Better Auth's own `name` holds the first name. Empty until the person fills it in
      lastName: { type: "string", required: false },
      // Set by the sign-in form, and used only for new users: `signIn.emailOtp({ email, otp, locale })`.
      // After sign-in, the form opens the next page in `data.user.locale`
      locale: {
        type: [...routing.locales],
        required: true,
        defaultValue: routing.defaultLocale,
        // Better Auth doesn't check the value against `type`
        validator: { input: z.enum(routing.locales) },
      },
    },
  },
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

      sendVerificationOTP: async ({ email, otp, type }, ctx) => {
        // The plugin also has codes for passwords and email changes, which we don't use
        if (type !== "sign-in") return;

        // Set by the sign-in form: `emailOtp.sendVerificationOtp({ email, type: "sign-in" }, { headers: { "Accept-Language": locale } })`
        const language = ctx?.headers?.get("accept-language");
        const locale = hasLocale(routing.locales, language)
          ? language
          : routing.defaultLocale;

        await sendCodeEmail({
          to: email,
          code: otp,
          locale,
          purpose: "sign-in",
        });
      },
    }),

    nextCookies(), // Must stay last
  ],
});
