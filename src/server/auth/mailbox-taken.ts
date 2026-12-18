import { and, eq, ne } from "drizzle-orm";
import { canonicalEmail } from "@/lib/canonical-email";
import { db } from "@/server/db";
import { users } from "@/server/db/auth-schema";

/** Whether an account other than `exceptUserId` has `email`'s mailbox, however the address is spelled */
export async function mailboxTaken(email: string, exceptUserId?: string) {
  const mailbox = eq(users.emailCanonical, canonicalEmail(email));
  const owners = await db.$count(
    users,
    and(mailbox, exceptUserId ? ne(users.id, exceptUserId) : undefined),
  );
  return owners > 0;
}
