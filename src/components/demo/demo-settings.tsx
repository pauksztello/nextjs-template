"use client";

import { useTranslations } from "next-intl";
import { openSettings } from "@/components/settings/settings-dialog";
import { Button } from "@/components/ui/button";

/** Placeholder to try the settings dialog. Delete when no longer needed */
export function DemoSettings() {
  const t = useTranslations("DemoSettings");

  return (
    <Button variant="outline" onClick={() => openSettings("account")}>
      {t("open")}
    </Button>
  );
}
