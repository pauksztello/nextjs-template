"use client";

import { useTranslations } from "next-intl";
import { CodeConfirmForm } from "@/components/auth/code-confirm-form";
import { ListButtonRow } from "@/components/list-group";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { useSuccessToast } from "@/hooks/use-success-toast";
import {
  disconnectGoogle,
  disconnectGoogleWithCode,
} from "@/server/auth/actions";

/** The Disconnect row of the Google group, opening a dialog that confirms it with a code sent to `email` */
export function DisconnectGoogleDialog({ email }: { email: string }) {
  const t = useTranslations("SignInMethodsSettings");
  const successToast = useSuccessToast();

  return (
    <ResponsiveDialog
      title={t("disconnectTitle")}
      description={t("disconnectDescription", { email })}
      trigger={<ListButtonRow label={t("disconnect")} destructive />}
    >
      <CodeConfirmForm
        start={disconnectGoogle}
        confirm={disconnectGoogleWithCode}
        onDone={() => successToast(t("disconnected"))}
        codeSentText={t("codeSent", { email })}
        submitLabel={t("sendCode")}
        confirmLabel={t("disconnect")}
        autoSubmit
      />
    </ResponsiveDialog>
  );
}
