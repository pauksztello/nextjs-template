"use client";

import { useTranslations } from "next-intl";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import {
  closeSettings,
  useSettingsPlace,
} from "@/components/settings/settings-place";

/**
 * The privacy settings in a window of their own, open at the `consent` place. For mobile, and for pages without the
 * SettingsDialog. Reads the URL, so render it inside `<Suspense>`
 */
export function PrivacySettingsDialog() {
  const t = useTranslations("SettingsDialog");

  return (
    <ResponsiveDialog
      title={t("privacy")}
      open={useSettingsPlace() === "consent"}
      onOpenChange={(open) => {
        if (!open) closeSettings();
      }}
    >
      <PrivacySettings />
    </ResponsiveDialog>
  );
}
