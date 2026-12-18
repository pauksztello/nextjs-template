import { and, eq } from "drizzle-orm";
import { db } from "@/server/db";
import { accounts } from "@/server/db/auth-schema";

/** Whether this user can sign in with Google */
export async function hasGoogleSignIn(userId: string) {
  const google = await db.$count(
    accounts,
    and(eq(accounts.userId, userId), eq(accounts.providerId, "google")),
  );
  return google > 0;
}
