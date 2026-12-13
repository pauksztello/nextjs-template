import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { after } from "next/server";
import { secondaryStorage } from "@/server/auth/secondary-storage";
import { db } from "@/server/db";
import * as schema from "@/server/db/auth-schema";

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
      sendMagicLink: async ({ email, url }) => {
        if (process.env.NODE_ENV === "production")
          throw new Error("No email provider is set up to send magic links");

        console.log(`Magic link for ${email}: ${url}`);
      },
    }),

    nextCookies(), // Must stay last
  ],
});
