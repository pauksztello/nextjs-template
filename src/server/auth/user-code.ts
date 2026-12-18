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

/**
 * Emails a signed-in user a code to their email address, in their account's language, or says they've had too many.
 * The one place such a code is made. `type` is what Better Auth stores it under, for the endpoint that will check it
 */
export async function emailUserCode(
  user: { id: string; email: string; locale: Locale },
  type: "sign-in" | "email-verification",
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
    body: { email: user.email, type },
  });
  await sendCodeEmail({ to: user.email, code, locale: user.locale, purpose });
  return { codeSent: true };
}

/** Better Auth's error about a code, as one of ours. Anything that isn't Better Auth's goes on up */
export function codeErrorFor(error: unknown): CodeError {
  if (!isAPIError(error)) throw error;
  return toCodeError({ status: error.statusCode, code: error.body?.code });
}
