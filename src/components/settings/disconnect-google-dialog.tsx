"use client";

import { useTranslations } from "next-intl";
import { CodeConfirmForm } from "@/components/auth/code-confirm-form";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { SettingsButtonRow } from "@/components/settings/settings-group";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  disconnectGoogle,
  disconnectGoogleWithCode,
} from "@/server/auth/actions";

/**
 * The Disconnect button of the Google row, or a row of its own on mobile, opening a dialog that confirms it with a code
 * sent to `email`
 */
export function DisconnectGoogleDialog({ email }: { email: string }) {
  const t = useTranslations("SignInMethodsSettings");

  return (
    <ResponsiveDialog
      title={t("disconnectTitle")}
      description={t("disconnectDescription", { email })}
      trigger={
        useIsMobile() ? (
          <SettingsButtonRow label={t("disconnect")} destructive />
        ) : (
          <Button variant="outline">{t("disconnect")}</Button>
        )
      }
    >
      <CodeConfirmForm
        start={disconnectGoogle}
        confirm={disconnectGoogleWithCode}
        onDone={() => toast.add({ title: t("disconnected"), type: "success" })}
        codeSentText={t("codeSent", { email })}
        submitLabel={t("sendCode")}
        confirmLabel={t("disconnect")}
        autoSubmit
      />
    </ResponsiveDialog>
  );
}
