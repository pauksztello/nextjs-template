import { and, eq, ne } from "drizzle-orm";
import { canonicalEmail } from "@/lib/canonical-email";
import { db } from "@/server/db";
import { users } from "@/server/db/auth-schema";

/** Whether an account other than `exceptUserId` has `email`'s mailbox, however the address is spelled */
export async function mailboxTaken(email: string, exceptUserId?: string) {
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.emailCanonical, canonicalEmail(email)),
        exceptUserId ? ne(users.id, exceptUserId) : undefined,
      ),
    )
    .limit(1);
  return owner !== undefined;
}
