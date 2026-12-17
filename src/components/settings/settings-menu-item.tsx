"use client";

import { Settings01Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/icon";
import { openSettings } from "@/components/settings/settings-dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

/** A menu item that opens the settings dialog */
export function SettingsMenuItem() {
  const t = useTranslations("SettingsDialog");

  return (
    <DropdownMenuItem onClick={() => openSettings("account")}>
      <Icon icon={Settings01Icon} />
      {t("title")}
    </DropdownMenuItem>
  );
}
