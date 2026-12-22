"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { GoogleLogo } from "@/components/auth/google-logo";
import { DisconnectGoogleDialog } from "@/components/settings/disconnect-google-dialog";
import {
  SettingsButtonRow,
  SettingsGroup,
  SettingsRow,
} from "@/components/settings/settings-group";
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
import { useIsMobile } from "@/hooks/use-mobile";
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
  const { connect, isPending, failed } = useConnectGoogle();
  const description = connected
    ? t("googleConnected")
    : t("googleNotConnected");

  if (useIsMobile()) {
    return (
      <SettingsGroup
        footer={
          <>
            {description}
            <div className="*:px-0! *:text-[0.8125rem]">
              <ConnectError email={email} failed={failed} />
            </div>
          </>
        }
      >
        {connected ? (
          <>
            <SettingsRow
              media={<GoogleLogo className="size-5" />}
              label="Google"
              value={t("connected")}
            />
            <DisconnectGoogleDialog email={email} />
          </>
        ) : (
          <SettingsButtonRow
            media={<GoogleLogo className="size-5" />}
            label="Google"
            value={!isPending && t("connect")}
            pending={isPending}
            chevron={!isPending}
            disabled={isPending}
            onClick={connect}
          />
        )}
      </SettingsGroup>
    );
  }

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
          {description}
        </FieldDescription>
        <ConnectError email={email} failed={failed} />
      </FieldContent>
      {connected ? (
        <DisconnectGoogleDialog email={email} />
      ) : (
        <Button variant="outline" disabled={isPending} onClick={connect}>
          {isPending && <Spinner data-icon="inline-start" />}
          {t("connect")}
        </Button>
      )}
    </Field>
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
