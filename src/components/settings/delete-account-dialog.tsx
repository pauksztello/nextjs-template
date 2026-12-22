"use client";

import { useTranslations } from "next-intl";
import { CodeConfirmForm } from "@/components/auth/code-confirm-form";
import { ListButtonRow } from "@/components/list-group";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { toast } from "@/components/ui/toast";
import { deleteAccountWithCode, sendDeletionCode } from "@/server/auth/actions";

/** The Delete account row, opening a dialog that confirms it with a code sent to `email` */
export function DeleteAccountDialog({ email }: { email: string }) {
  const t = useTranslations("DeleteAccountSettings");

  return (
    <ResponsiveDialog
      title={t("title")}
      description={t("dialogDescription")}
      trigger={<ListButtonRow label={t("title")} destructive />}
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
