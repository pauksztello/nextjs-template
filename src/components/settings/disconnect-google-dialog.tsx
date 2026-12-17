"use client";

import { useTranslations } from "next-intl";
import { CodeConfirmForm } from "@/components/auth/code-confirm-form";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  disconnectGoogle,
  disconnectGoogleWithCode,
} from "@/server/auth/actions";

/**
 * The Disconnect button of the Google row, opening a dialog, or a drawer on mobile, that asks first.
 * Signed in more than a day ago, Better Auth wants a fresh sign-in, so it asks for a code sent to `email` too
 */
export function DisconnectGoogleDialog({ email }: { email: string }) {
  const t = useTranslations("SignInMethodsSettings");

  return (
    <ResponsiveDialog
      title={t("disconnectTitle")}
      description={t("disconnectDescription", { email })}
      // As high as the settings drawer it opens from
      classNames={{ drawer: "h-[80dvh] max-h-none" }}
      trigger={<Button variant="outline">{t("disconnect")}</Button>}
    >
      <CodeConfirmForm
        start={disconnectGoogle}
        confirm={disconnectGoogleWithCode}
        onDone={() => toast.add({ title: t("disconnected"), type: "success" })}
        codeSentText={t("codeSent", { email })}
        submitLabel={t("disconnect")}
        autoSubmit
      />
    </ResponsiveDialog>
  );
}
