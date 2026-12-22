"use client";

import { useTranslations } from "next-intl";
import { ListButtonRow } from "@/components/list-group";
import { SignOutConfirmDialog } from "@/components/settings/sign-out-confirm-dialog";
import { signOut } from "@/server/auth/actions";

/** On mobile, the row that signs out, in place of the account menu's item. Asks first, like this device's row in Devices */
export function SignOutRow() {
  const t = useTranslations("SessionsSettings");

  return (
    <SignOutConfirmDialog
      title={t("signOutCurrentTitle")}
      description={t("signOutCurrentDescription")}
      onConfirm={signOut}
      trigger={<ListButtonRow label={t("signOut")} destructive />}
    />
  );
}
