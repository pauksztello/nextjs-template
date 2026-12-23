"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { GoogleLogo } from "@/components/auth/google-logo";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ListButtonRow, ListGroup, ListRow } from "@/components/list-group";
import { toast } from "@/components/ui/toast";
import { useRedirectError } from "@/hooks/use-redirect-error";
import { useSuccessToast } from "@/hooks/use-success-toast";
import { authClient } from "@/lib/auth-client";
import { disconnectGoogle } from "@/server/auth/actions";

/** The logo at the size of the other rows' icons */
const googleTile = (
  <span className="flex size-7.5 shrink-0 items-center justify-center rounded-md border bg-white">
    <GoogleLogo className="size-4.5" />
  </span>
);

/** Our message for each `?error=` Better Auth adds when sending the browser back that the person can act on */
const connectErrors: Record<
  string,
  "connectCancelled" | "connectOtherEmail" | "connectTaken"
> = {
  access_denied: "connectCancelled",
  email_does_not_match: "connectOtherEmail",
  account_already_linked_to_different_user: "connectTaken",
};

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
  const redirectError = useRedirectError();
  const error = failed
    ? "connectFailed"
    : redirectError && (connectErrors[redirectError] ?? "connectFailed");

  return (
    <ListGroup
      footer={connected ? t("googleConnected") : t("googleNotConnected")}
      error={error ? t(error, { email }) : undefined}
    >
      {connected ? (
        <>
          <ListRow media={googleTile} label="Google" value={t("connected")} />
          <DisconnectGoogleRow email={email} />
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
          onClick={connect}
        />
      )}
    </ListGroup>
  );
}

/** Disconnects Google, after asking. The account then signs in with a code sent to `email` */
function DisconnectGoogleRow({ email }: { email: string }) {
  const t = useTranslations("SignInMethodsSettings");
  const successToast = useSuccessToast();

  const disconnect = async () => {
    const { ok } = await disconnectGoogle().catch(() => ({ ok: false }));
    if (!ok) return toast.add({ title: t("disconnectFailed"), type: "error" });
    successToast(t("disconnected"));
  };

  return (
    <ConfirmDialog
      title={t("disconnectTitle")}
      description={t("disconnectDescription", { email })}
      confirmLabel={t("disconnect")}
      onConfirm={disconnect}
      trigger={<ListButtonRow label={t("disconnect")} destructive />}
    />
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
      try {
        const { error } = await authClient.linkSocial({
          provider: "google",
          callbackURL: here,
          errorCallbackURL: here,
        });
        if (error) setFailed(true);
      } catch {
        // The server couldn't be reached
        setFailed(true);
      }
    });

  return { connect, isPending, failed };
}
