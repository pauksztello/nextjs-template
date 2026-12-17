import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { after } from "next/server";
import { hasLocale } from "next-intl";
import * as z from "zod";
import { routing } from "@/i18n/routing";
import { secondaryStorage } from "@/server/auth/secondary-storage";
import { db } from "@/server/db";
import * as schema from "@/server/db/auth-schema";
import { sendSignInCodeEmail } from "@/server/email/sign-in-code";
import { trustedOrigins } from "@/server/trusted-origins";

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
  user: {
    additionalFields: {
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
    emailOTP({
      storeOTP: "encrypted",
      expiresIn: 5 * 60, // Also stated in the email
      sendVerificationOTP: async ({ email, otp, type }, ctx) => {
        // The plugin also has codes for passwords and email changes, which we don't use
        if (type !== "sign-in") return;

        if (process.env.NODE_ENV === "development") {
          console.log(`Sign-in code for ${email}: ${otp}`);
          return;
        }

        // Set by the sign-in form: `emailOtp.sendVerificationOtp({ email, type: "sign-in" }, { headers: { "Accept-Language": locale } })`
        const language = ctx?.headers?.get("accept-language");
        const locale = hasLocale(routing.locales, language)
          ? language
          : routing.defaultLocale;

        await sendSignInCodeEmail({ to: email, code: otp, locale });
      },
    }),

    nextCookies(), // Must stay last
  ],
});
