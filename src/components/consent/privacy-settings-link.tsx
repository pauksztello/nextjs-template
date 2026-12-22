"use client";

import { ConsentDialogLink } from "c15t/next";
import { useTranslations } from "next-intl";
import { openPrivacySettings } from "@/components/consent/open-privacy-settings";
import { buttonVariants } from "@/components/ui/button";

/** Opens the privacy settings from a page. c15t hides it where the visitor has nothing to choose */
export function PrivacySettingsLink() {
  const t = useTranslations("Consent");

  return (
    <ConsentDialogLink
      onClick={openPrivacySettings}
      className={buttonVariants({ variant: "ghost", size: "sm" })}
    >
      {t("settings")}
    </ConsentDialogLink>
  );
}
