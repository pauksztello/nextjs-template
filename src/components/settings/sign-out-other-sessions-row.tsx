"use client";

import { useTranslations } from "next-intl";
import { ListButtonRow } from "@/components/list-group";
import { SignOutConfirmDialog } from "@/components/settings/sign-out-confirm-dialog";
import { toast } from "@/components/ui/toast";
import { useSuccessToast } from "@/hooks/use-success-toast";
import { endOtherSessions } from "@/server/auth/actions";

/** The row that signs out every session but this one, after asking */
export function SignOutOtherSessionsRow() {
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
      trigger={<ListButtonRow label={t("signOutOthers")} destructive />}
    />
  );
}
