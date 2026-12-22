"use client";

import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { toast } from "@/components/ui/toast";

/**
 * Asks before signing out. Signing out this session renders the page again, signed out, which closes it anyway.
 * A rejected `onConfirm`, as when the connection drops, says signing out failed
 */
export function SignOutConfirmDialog({
  onConfirm,
  ...props
}: Omit<
  React.ComponentProps<typeof ConfirmDialog>,
  "confirmLabel" | "destructive"
>) {
  const t = useTranslations("SessionsSettings");

  return (
    <ConfirmDialog
      {...props}
      confirmLabel={t("signOut")}
      onConfirm={() =>
        onConfirm().catch(() =>
          toast.add({ title: t("signOutFailed"), type: "error" }),
        )
      }
    />
  );
}
