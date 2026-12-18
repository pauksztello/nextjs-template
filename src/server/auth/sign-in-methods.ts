import { and, eq } from "drizzle-orm";
import { db } from "@/server/db";
import { accounts } from "@/server/db/auth-schema";

/** Whether this user can sign in with Google */
export async function hasGoogleSignIn(userId: string) {
  const [google] = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.providerId, "google")))
    .limit(1);
  return google !== undefined;
}
