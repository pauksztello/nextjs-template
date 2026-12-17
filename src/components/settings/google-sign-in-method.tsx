"use client";

import { useTranslations } from "next-intl";
import { Suspense, useState, useTransition } from "react";
import { GoogleLogo } from "@/components/auth/google-logo";
import { DisconnectGoogleDialog } from "@/components/settings/disconnect-google-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldTitle,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { useRedirectError } from "@/hooks/use-redirect-error";
import { authClient } from "@/lib/auth-client";

/** The Google row of Sign-in methods: Connect, which leaves for Google and comes back here, or Disconnect */
export function GoogleSignInMethod({
  connected,
  email,
}: {
  connected: boolean;
  email: string;
}) {
  const t = useTranslations("SignInMethodsSettings");

  return (
    <Field variant="settings">
      <FieldContent>
        <FieldTitle>
          <GoogleLogo className="size-4" />
          Google
          {connected && <Badge variant="neutral">{t("connected")}</Badge>}
        </FieldTitle>
        {/* Not the pull-up shadcn gives a description followed by an input: here the error follows it */}
        <FieldDescription className="nth-last-2:mt-0">
          {connected ? t("googleConnected") : t("googleNotConnected")}
        </FieldDescription>
        {/* Reads the URL, so it can't be part of the page's static shell */}
        <Suspense>
          <ConnectError email={email} />
        </Suspense>
      </FieldContent>
      {connected ? (
        <DisconnectGoogleDialog email={email} />
      ) : (
        <ConnectGoogleButton />
      )}
    </Field>
  );
}

/** Leaves for Google, which links the account and comes back to this page, settings open, with `?error=` if it failed */
function ConnectGoogleButton() {
  const t = useTranslations("SignInMethodsSettings");
  const [isPending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  const connect = () =>
    startTransition(async () => {
      setFailed(false);
      const here = window.location.pathname + window.location.search;
      const { error } = await authClient.linkSocial({
        provider: "google",
        callbackURL: here,
        errorCallbackURL: here,
      });
      if (error) setFailed(true);
    });

  return (
    // Full width in the drawer, like the other rows' buttons
    <div className="flex flex-col gap-2 md:items-end">
      <Button variant="outline" disabled={isPending} onClick={connect}>
        {isPending && <Spinner data-icon="inline-start" />}
        {t("connect")}
      </Button>
      {failed && <FieldError>{t("connectFailed")}</FieldError>}
    </div>
  );
}

/** Why connecting failed, from the error Better Auth adds when sending the browser back */
function ConnectError({ email }: { email: string }) {
  const t = useTranslations("SignInMethodsSettings");
  const error = useRedirectError();
  if (!error) return null;

  switch (error) {
    case "access_denied":
      return <FieldError>{t("connectCancelled")}</FieldError>;
    case "email_does_not_match":
      return <FieldError>{t("connectOtherEmail", { email })}</FieldError>;
    case "account_already_linked_to_different_user":
      return <FieldError>{t("connectTaken")}</FieldError>;
    default:
      return <FieldError>{t("connectFailed")}</FieldError>;
  }
}
