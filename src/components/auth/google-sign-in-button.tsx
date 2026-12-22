"use client";

import { useLocale, useTranslations } from "next-intl";
import { Suspense, useState, useTransition } from "react";
import { GoogleLogo } from "@/components/auth/google-logo";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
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
      const { error } = await authClient.signIn.social({
        provider: "google",
        ...googleSignInOptions({ locale, next: next ?? currentNextPath() }),
      });
      // On success the browser is already on its way to Google
      if (error) setFailed(true);
    });

  return (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={disabled || isPending}
        // Like the groups on a mobile sheet, which its own grey would blend into
        className="in-data-[slot=drawer-content]:border-transparent! in-data-[slot=drawer-content]:bg-popover!"
        onClick={signIn}
      >
        {isPending ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <GoogleLogo data-icon="inline-start" />
        )}
        {t("continue")}
      </Button>
      {failed ? (
        <FieldError>{t("failed")}</FieldError>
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

  return <FieldError>{t(googleErrors[error] ?? "failed")}</FieldError>;
}
