"use client";

import { useTranslations } from "next-intl";
import { SettingsButtonRow } from "@/components/settings/settings-group";
import { SignOutConfirmDialog } from "@/components/settings/sign-out-confirm-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSuccessToast } from "@/hooks/use-success-toast";
import { endOtherSessions } from "@/server/auth/actions";

/** Signs out every session but this one, after asking in a dialog. On mobile, a row */
export function SignOutOtherSessionsButton() {
  const t = useTranslations("SessionsSettings");
  const successToast = useSuccessToast();

  const signOutOthers = async () => {
    const { ok } = await endOtherSessions();
    if (ok) successToast(t("signedOutOthers"));
    else toast.add({ title: t("signOutFailed"), type: "error" });
  };

  return (
    <SignOutConfirmDialog
      title={t("signOutOthersTitle")}
      description={t("signOutOthersDescription")}
      onConfirm={signOutOthers}
      trigger={
        useIsMobile() ? (
          <SettingsButtonRow label={t("signOutOthers")} destructive />
        ) : (
          <Button variant="outline">{t("signOutOthers")}</Button>
        )
      }
    />
  );
}
