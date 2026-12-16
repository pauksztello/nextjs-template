"use client";

import { useTranslations } from "next-intl";
import { useSettingsTab } from "@/components/settings/settings-dialog";
import { Button } from "@/components/ui/button";

/** Placeholder to try the settings dialog. Reads the URL, so render it inside `<Suspense>`. Delete when no longer needed */
export function DemoSettings() {
  const t = useTranslations("DemoSettings");
  const [, setTab] = useSettingsTab();

  return (
    <Button variant="outline" onClick={() => setTab("account")}>
      {t("open")}
    </Button>
  );
}
