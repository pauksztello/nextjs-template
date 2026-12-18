import { after } from "next/server";
import type { CodeError } from "@/lib/email-code";
import { auth } from "@/server/auth";
import { mailboxTaken } from "@/server/auth/mailbox-taken";
import { codeErrorFor } from "@/server/auth/user-code";
import { sendEmailChangedEmail } from "@/server/email/email-changed-email";

// Changing the email address takes three steps: a code to the current address (sendEmailChangeCode in actions.ts),
// then requestEmailChange with that code, then confirmEmailChange with the code sent to the pending email address.
// Server-only: our Server Actions call these, and Better Auth's HTTP paths for it are disabled

/** Why a step of the change didn't work: a code's error, or the pending email address already has an account */
export type EmailChangeError = CodeError | "taken";

/** Checks the current address's code, then emails a code to `pendingEmail`, or says it already has an account */
export async function requestEmailChange(
  requestHeaders: Headers,
  pendingEmail: string,
  currentCode: string,
): Promise<{ error?: EmailChangeError }> {
  try {
    await auth.api.requestEmailChangeEmailOTP({
      body: { newEmail: pendingEmail, otp: currentCode },
      headers: requestHeaders,
    });
  } catch (error) {
    return { error: codeErrorFor(error) };
  }

  // Better Auth sends no code to an address that has an account, and says nothing, so it can't be asked who has one.
  // We say so, but only here, after a right code: each answer costs a code from the person's own inbox.
  // Taken also when another account has the same mailbox, spelled another way, like a Gmail address with other dots.
  // The person's own mailbox is theirs to respell
  const current = await auth.api.getSession({ headers: requestHeaders });
  if (await mailboxTaken(pendingEmail, current?.user.id))
    return { error: "taken" };
  return {};
}

/** Changes the email address to `pendingEmail` with the code sent to it, then tells the old address */
export async function confirmEmailChange(
  requestHeaders: Headers,
  pendingEmail: string,
  code: string,
): Promise<{ error?: CodeError }> {
  const current = await auth.api.getSession({ headers: requestHeaders });
  if (!current) return { error: "error" };
  const { email, locale } = current.user;
  // Another spelling of the mailbox may have signed up since requestEmailChange checked it
  if (await mailboxTaken(pendingEmail, current.user.id)) {
    return { error: "spellingTaken" };
  }

  try {
    await auth.api.changeEmailEmailOTP({
      body: { newEmail: pendingEmail, otp: code },
      headers: requestHeaders,
    });
  } catch (error) {
    return { error: codeErrorFor(error) };
  }

  // Nothing in Better Auth tells the old address. The response doesn't wait for it
  after(() =>
    sendEmailChangedEmail({ to: email, newEmail: pendingEmail, locale }),
  );
  return {};
}
