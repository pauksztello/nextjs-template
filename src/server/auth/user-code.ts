import { isAPIError } from "better-auth/api";
import type { Locale } from "next-intl";
import { type CodeError, toCodeError } from "@/lib/email-code";
import { auth } from "@/server/auth";
import { secondaryStorage } from "@/server/auth/secondary-storage";
import {
  type CodeEmailPurpose,
  sendCodeEmail,
} from "@/server/email/code-email";

/** How many codes one account can be emailed in an hour. Also what `EmailCode.tooManyCodes` tells the person */
const CODES_PER_HOUR = 10;

// A signed-in person's code, for what a session alone mustn't do: deleting the account, disconnecting Google, changing
// the email address. Made and checked here only, by our Server Actions, never over HTTP, and it can't sign in:
// Better Auth stores it as an `email-verification` code, apart from sign-in codes
// (docs/adr/0007-a-code-gates-sensitive-settings-actions.md). One type for all of them, so a code sent for one
// confirms another, and a new code replaces the last. Either takes the same session and the same inbox

/**
 * Emails a signed-in user a code to their email address, in their account's language, or says they've had too many.
 * The one place such a code is made
 */
export async function emailUserCode(
  user: { id: string; email: string; locale: Locale },
  purpose: CodeEmailPurpose,
): Promise<{ codeSent: true } | { error: "tooManyCodes" }> {
  // Better Auth's rate limit covers HTTP only, and each new code brings 3 new guesses. So the sends are counted here,
  // or a session alone could keep asking and guessing
  const sent = await secondaryStorage.increment(
    `user-codes:${user.id}`,
    60 * 60,
  );
  if (sent > CODES_PER_HOUR) return { error: "tooManyCodes" };

  const code = await auth.api.createVerificationOTP({
    body: { email: user.email, type: "email-verification" },
  });
  await sendCodeEmail({ to: user.email, code, locale: user.locale, purpose });
  return { codeSent: true };
}

/**
 * Checks the code emailUserCode sent to `user`, and uses it up. Signs no one in. Changing the email address checks
 * its code through Better Auth's own endpoint instead (src/server/auth/email-change.ts)
 */
export async function confirmUserCode(
  user: { email: string },
  code: string,
): Promise<{ error?: CodeError }> {
  try {
    await auth.api.verifyEmailOTP({ body: { email: user.email, otp: code } });
  } catch (error) {
    return { error: codeErrorFor(error) };
  }
  return {};
}

/** Better Auth's error about a code, as one of ours. Anything that isn't Better Auth's goes on up */
export function codeErrorFor(error: unknown): CodeError {
  if (!isAPIError(error)) throw error;
  return toCodeError({ status: error.statusCode, code: error.body?.code });
}
