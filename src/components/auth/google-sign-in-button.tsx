"use client";

import { useLocale, useTranslations } from "next-intl";
import { Suspense, useState, useTransition } from "react";
import { GoogleLogo } from "@/components/auth/google-logo";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { useRedirectError } from "@/hooks/use-redirect-error";
import { authClient } from "@/lib/auth-client";
import { googleSignInOptions } from "@/lib/google-sign-in";
import { currentNextPath } from "@/lib/next-path";

/**
 * "Continue with Google": leaves for Google, which comes back signed in, to `?next=` in the account's language.
 * A new Google account gets an account here, as a new email does. Show it only where the server has Google's credentials
 */
export function GoogleSignInButton({ disabled }: { disabled?: boolean }) {
  const t = useTranslations("GoogleSignIn");
  const locale = useLocale();
  const [isPending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  const signIn = () =>
    startTransition(async () => {
      setFailed(false);
      const { error } = await authClient.signIn.social({
        provider: "google",
        ...googleSignInOptions({ locale, next: currentNextPath() }),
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

/** Why the last Google sign-in failed, from the `?error=` Better Auth adds when sending the browser back here */
function GoogleSignInError() {
  const t = useTranslations("GoogleSignIn");
  const error = useRedirectError();
  if (!error) return null;

  // Google's answer when the person backs out. Anything else is ours or Google's to fix, not theirs
  return (
    <FieldError>
      {t(error === "access_denied" ? "cancelled" : "failed")}
    </FieldError>
  );
}
