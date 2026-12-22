"use client";

import { Logout03Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { SettingsButtonRow } from "@/components/settings/settings-group";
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
      trigger={
        <SettingsButtonRow
          icon={Logout03Icon}
          tile="bg-zinc-500"
          label={t("signOut")}
        />
      }
    />
  );
}
