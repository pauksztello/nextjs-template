"use client";

import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ListButtonRow } from "@/components/list-group";
import { toast } from "@/components/ui/toast";
import { useSuccessToast } from "@/hooks/use-success-toast";
import { endOtherSessions, endSession, signOut } from "@/server/auth/actions";

/** A row that signs out, after asking. `action` gives `false`, or rejects as when the connection drops, if it couldn't */
function ConfirmedRow({
  label,
  action,
  ...question
}: Pick<React.ComponentProps<typeof ConfirmDialog>, "title" | "description"> & {
  label: string;
  action: () => Promise<boolean>;
}) {
  const t = useTranslations("SessionsSettings");

  const signOutOrSayWhy = async () => {
    const ok = await action().catch(() => false);
    if (!ok) toast.add({ title: t("signOutFailed"), type: "error" });
  };

  return (
    <ConfirmDialog
      {...question}
      confirmLabel={t("signOut")}
      onConfirm={signOutOrSayWhy}
      trigger={<ListButtonRow label={label} destructive />}
    />
  );
}

/** Signs out of this device, after which the page renders again, signed out */
export function SignOutRow() {
  const t = useTranslations("SessionsSettings");

  return (
    <ConfirmedRow
      label={t("signOut")}
      title={t("signOutCurrentTitle")}
      description={t("signOutCurrentDescription")}
      action={async () => {
        await signOut();
        return true;
      }}
    />
  );
}

/** Signs out of another device */
export function SignOutDeviceRow({
  sessionId,
  device,
  onSignedOut,
}: {
  sessionId: string;
  /** Its name */
  device: string;
  onSignedOut: () => void;
}) {
  const t = useTranslations("SessionsSettings");
  const successToast = useSuccessToast();

  return (
    <ConfirmedRow
      label={t("signOut")}
      title={t("signOutDeviceTitle", { device })}
      action={async () => {
        const { ok } = await endSession(sessionId);
        if (ok) {
          successToast(t("signedOut", { device }));
          onSignedOut();
        }
        return ok;
      }}
    />
  );
}

/** Signs out of every device but this one */
export function SignOutOtherDevicesRow() {
  const t = useTranslations("SessionsSettings");
  const successToast = useSuccessToast();

  return (
    <ConfirmedRow
      label={t("signOutOthers")}
      title={t("signOutOthersTitle")}
      description={t("signOutOthersDescription")}
      action={async () => {
        const { ok } = await endOtherSessions();
        if (ok) successToast(t("signedOutOthers"));
        return ok;
      }}
    />
  );
}
