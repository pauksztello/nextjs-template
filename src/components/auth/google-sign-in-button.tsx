"use client";

import { useLocale, useTranslations } from "next-intl";
import { Suspense, useState, useTransition } from "react";
import { GoogleLogo } from "@/components/auth/google-logo";
import { Button } from "@/components/ui/button";
import { WindowText } from "@/components/window";
import { useRedirectError } from "@/hooks/use-redirect-error";
import { authClient } from "@/lib/auth-client";
import { EMAIL_SPELLING_TAKEN } from "@/lib/canonical-email";
import { googleSignInOptions } from "@/lib/google-sign-in";
import { currentNextPath } from "@/lib/next-path";

/**
 * "Continue with Google": leaves for Google, which comes back signed in, to `next` in the account's language,
 * or to the URL's `?next=` when left out.
 * A new Google account gets an account here, as a new email does. Show it only where the server has Google's credentials
 */
export function GoogleSignInButton({
  disabled,
  next,
}: {
  disabled?: boolean;
  next?: string;
}) {
  const t = useTranslations("GoogleSignIn");
  const locale = useLocale();
  const [isPending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  const signIn = () =>
    startTransition(async () => {
      setFailed(false);
      try {
        const { error } = await authClient.signIn.social({
          provider: "google",
          ...googleSignInOptions({ locale, next: next ?? currentNextPath() }),
        });
        // On success the browser is already on its way to Google
        if (error) setFailed(true);
      } catch {
        // The server couldn't be reached
        setFailed(true);
      }
    });

  return (
    <>
      <Button
        type="button"
        variant="raised"
        size="lg"
        pending={isPending}
        disabled={disabled}
        onClick={signIn}
      >
        {!isPending && <GoogleLogo />}
        {t("continue")}
      </Button>
      {failed ? (
        <WindowText error>{t("failed")}</WindowText>
      ) : (
        // Reads the URL, so it can't be part of the page's static shell
        <Suspense>
          <GoogleSignInError />
        </Suspense>
      )}
    </>
  );
}

/**
 * Our message for each `?error=` the person can act on: Google's when they back out, ours when the Gmail address has
 * an account spelled another way. Anything else is ours or Google's to fix, not theirs
 */
const googleErrors: Record<string, "cancelled" | "spellingTaken"> = {
  access_denied: "cancelled",
  [EMAIL_SPELLING_TAKEN]: "spellingTaken",
};

/** Why the last Google sign-in failed, from the `?error=` Better Auth adds when sending the browser back here */
function GoogleSignInError() {
  const t = useTranslations("GoogleSignIn");
  const error = useRedirectError();
  if (!error) return null;

  return <WindowText error>{t(googleErrors[error] ?? "failed")}</WindowText>;
}
