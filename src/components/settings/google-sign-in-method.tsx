"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { GoogleLogo } from "@/components/auth/google-logo";
import { ListButtonRow, ListGroup, ListRow } from "@/components/list-group";
import { DisconnectGoogleDialog } from "@/components/settings/disconnect-google-dialog";
import { FieldError } from "@/components/ui/field";
import { useRedirectError } from "@/hooks/use-redirect-error";
import { authClient } from "@/lib/auth-client";

/** The logo at the size of the other rows' icons */
const googleTile = (
  <span className="flex size-7.5 shrink-0 items-center justify-center rounded-lg border bg-white">
    <GoogleLogo className="size-4.5" />
  </span>
);

/** The Google group of the sign-in methods: Connect, which leaves for Google and comes back here, or Disconnect */
export function GoogleSignInMethod({
  connected,
  email,
}: {
  connected: boolean;
  email: string;
}) {
  const t = useTranslations("SignInMethodsSettings");
  const { connect, isPending, failed } = useConnectGoogle();

  return (
    <ListGroup
      footer={
        <>
          {connected ? t("googleConnected") : t("googleNotConnected")}
          <ConnectError email={email} failed={failed} />
        </>
      }
    >
      {connected ? (
        <>
          <ListRow media={googleTile} label="Google" value={t("connected")} />
          <DisconnectGoogleDialog email={email} />
        </>
      ) : (
        <ListButtonRow
          media={googleTile}
          label="Google"
          // No chevron: it leaves for Google, and doesn't open a screen here
          value={
            !isPending && (
              <span className="font-medium text-foreground">
                {t("connect")}
              </span>
            )
          }
          pending={isPending}
          disabled={isPending}
          onClick={connect}
        />
      )}
    </ListGroup>
  );
}

/** Leaves for Google, which links the account and comes back to this page, settings open, with `?error=` if it failed */
function useConnectGoogle() {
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

  return { connect, isPending, failed };
}

/** Why connecting failed: before leaving for Google (`failed`), or from the error Better Auth adds when sending the browser back */
function ConnectError({ email, failed }: { email: string; failed: boolean }) {
  const t = useTranslations("SignInMethodsSettings");
  const error = useRedirectError();
  if (failed) return <FieldError>{t("connectFailed")}</FieldError>;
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
