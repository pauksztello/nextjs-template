import { and, eq } from "drizzle-orm";
import { cacheTag, revalidateTag } from "next/cache";
import { db } from "@/server/db";
import { accounts } from "@/server/db/auth-schema";

const googleSignInTag = (userId: string) => `google-sign-in:${userId}`;

/**
 * Whether this user can sign in with Google. Cached by user ID, so prefetches have it, and dropped by
 * forgetGoogleSignIn when Google is linked or unlinked, so it's never out of date.
 * DOCS: node_modules/next/dist/docs/app/guides/authentication-with-cache-components.md, step 4
 */
export async function hasGoogleSignIn(userId: string) {
  "use cache";
  cacheTag(googleSignInTag(userId));

  const [google] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "google")))
    .limit(1);
  return google !== undefined;
}

/**
 * Drops hasGoogleSignIn's answer. `expire: 0`, so the next render reads the database instead of the old answer;
 * in a Server Action that refreshes the page too.
 * DOCS: node_modules/next/dist/docs/app/api-reference/functions/revalidateTag.md
 */
export function forgetGoogleSignIn(userId: string) {
  revalidateTag(googleSignInTag(userId), { expire: 0 });
}
