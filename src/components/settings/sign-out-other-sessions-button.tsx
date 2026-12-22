"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { SettingsButtonRow } from "@/components/settings/settings-group";
import { SignOutConfirmDialog } from "@/components/settings/sign-out-confirm-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { endOtherSessions } from "@/server/auth/actions";

/** Signs out every session but this one, after asking in a dialog. On mobile, a row */
export function SignOutOtherSessionsButton() {
  const t = useTranslations("SessionsSettings");
  const [open, setOpen] = useState(false);

  const signOutOthers = async () => {
    const { ok } = await endOtherSessions();
    toast.add(
      ok
        ? { title: t("signedOutOthers"), type: "success" }
        : { title: t("signOutFailed"), type: "error" },
    );
  };

  return (
    <SignOutConfirmDialog
      title={t("signOutOthersTitle")}
      description={t("signOutOthersDescription")}
      onConfirm={signOutOthers}
      open={open}
      onOpenChange={setOpen}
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
