import { canonicalEmail } from "@/lib/canonical-email";
import { secondaryStorage } from "@/server/auth/secondary-storage";

/** How many codes can be sent in an hour, for each of the counts below */
const CODES_PER_HOUR = 10;

// Better Auth's own rate limit counts requests per IP and path, over HTTP only. It can't see that many IPs ask for
// codes to one mailbox, or that one session keeps calling our Server Actions. Each new code brings 3 new guesses, so
// counting the codes also limits the guesses, to 30 an hour

/** Counts a code, and says whether it's one too many */
async function isOverLimit(key: string) {
  return (await secondaryStorage.increment(key, 60 * 60)) > CODES_PER_HOUR;
}

/**
 * Counts a sign-in code to this address, and says whether its mailbox has had too many. Per mailbox, so a Gmail
 * address with other dots doesn't start over. Anyone can ask for these, so someone could use up another person's, who
 * then can't get a new code for up to an hour. The last one sent works until it's used up, and Google always does
 */
export const tooManySignInCodes = (email: string) =>
  isOverLimit(`sign-in-codes:${canonicalEmail(email)}`);

/**
 * Counts a code for a settings action, and says whether the account has had too many. Apart from sign-in codes, so
 * a stranger asking for those can't keep someone from their own settings
 */
export const tooManyUserCodes = (userId: string) =>
  isOverLimit(`user-codes:${userId}`);
