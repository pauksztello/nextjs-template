"use client";

import { Delete02Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { CodeConfirmForm } from "@/components/auth/code-confirm-form";
import { Icon } from "@/components/icon";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { SettingsButtonRow } from "@/components/settings/settings-group";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { deleteAccountWithCode, sendDeletionCode } from "@/server/auth/actions";

/** The Delete account button, or a row on mobile, opening a dialog that confirms it with a code sent to `email` */
export function DeleteAccountDialog({ email }: { email: string }) {
  const t = useTranslations("DeleteAccountSettings");

  return (
    <ResponsiveDialog
      title={t("dialogTitle")}
      description={t("dialogDescription")}
      trigger={
        useIsMobile() ? (
          <SettingsButtonRow
            icon={Delete02Icon}
            tile="bg-red-600"
            label={t("title")}
            destructive
          />
        ) : (
          <Button variant="destructive">
            <Icon icon={Delete02Icon} data-icon="inline-start" />
            {t("title")}
          </Button>
        )
      }
    >
      {/* No auto-submit: deleting waits for the button */}
      <CodeConfirmForm
        start={sendDeletionCode}
        confirm={deleteAccountWithCode}
        onDone={() => toast.add({ title: t("deleted"), type: "success" })}
        codeSentText={t("codeSent", { email })}
        submitLabel={t("sendCode")}
        confirmLabel={t("confirm")}
        destructive
      />
    </ResponsiveDialog>
  );
}
