import { isAPIError } from "better-auth/api";
import type { Locale } from "next-intl";
import { type CodeError, toCodeError } from "@/lib/email-code";
import { auth } from "@/server/auth";
import {
  type CodeEmailPurpose,
  sendCodeEmail,
} from "@/server/email/code-email";

/**
 * Emails a signed-in user a code to their email address, in their account's language. `type` is what Better Auth
 * stores it under, for the endpoint that will check it
 */
export async function emailUserCode(
  user: { email: string; locale: Locale },
  type: "sign-in" | "email-verification",
  purpose: CodeEmailPurpose,
) {
  const code = await auth.api.createVerificationOTP({
    body: { email: user.email, type },
  });
  await sendCodeEmail({ to: user.email, code, locale: user.locale, purpose });
}

/** Better Auth's error about a code, as one of ours. Anything that isn't Better Auth's goes on up */
export function codeErrorFor(error: unknown): CodeError {
  if (!isAPIError(error)) throw error;
  return toCodeError({ status: error.statusCode, code: error.body?.code });
}
