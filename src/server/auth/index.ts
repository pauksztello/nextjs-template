import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { after } from "next/server";
import { hasLocale } from "next-intl";
import { routing } from "@/i18n/routing";
import { secondaryStorage } from "@/server/auth/secondary-storage";
import { db } from "@/server/db";
import * as schema from "@/server/db/auth-schema";
import { sendMagicLinkEmail } from "@/server/email/magic-link";

export const auth = betterAuth({
  baseURL: process.env.NEXT_PUBLIC_ORIGIN,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
    transaction: true,
    usePlural: true,
  }),
  advanced: {
    backgroundTasks: { handler: after },
    database: { generateId: "uuid", joins: true },
  },
  secondaryStorage,
  plugins: [
    magicLink({
      storeToken: "hashed",
      expiresIn: 5 * 60, // Also stated in the email
      sendMagicLink: async ({ email, url, metadata }) => {
        if (process.env.NODE_ENV === "development") {
          console.log(`Magic link for ${email}: ${url}`);
          return;
        }

        // Passed by the sign-in form: `signIn.magicLink({ email, metadata: { locale } })`
        const locale = hasLocale(routing.locales, metadata?.locale)
          ? metadata.locale
          : routing.defaultLocale;

        await sendMagicLinkEmail({ to: email, url, locale });
      },
    }),

    nextCookies(), // Must stay last
  ],
});
