import { eq, inArray } from "drizzle-orm";
import { auth } from "@/server/auth";
import { db } from "@/server/db";
import { accounts, users } from "@/server/db/auth-schema";

/**
 * Deletes test accounts by email, with everything that hangs off them. Their sessions live in Redis, which deleting
 * the rows doesn't reach, so they're deleted too: left behind, they'd keep a browser signed in to an account that's gone
 */
export async function deleteUsers(emails: string[]) {
  const deleted = await db
    .delete(users)
    .where(inArray(users.email, emails))
    .returning({ id: users.id });
  const { internalAdapter } = await auth.$context;
  await Promise.all(
    deleted.map(({ id }) => internalAdapter.deleteUserSessions(id)),
  );
}

/** Connects a made-up Google account to the test account with this email, as if it had been through Google */
export async function connectGoogle(email: string) {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email));
  if (!user) throw new Error(`No account for ${email}`);
  await db.insert(accounts).values({
    accountId: crypto.randomUUID(),
    providerId: "google",
    userId: user.id,
  });
}
