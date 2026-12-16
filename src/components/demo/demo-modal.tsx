"use client";

import { useTranslations } from "next-intl";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";

/** Placeholder to try the dialog, and the drawer on mobile. Delete when no longer needed */
export function DemoModal() {
  const t = useTranslations("DemoModal");

  return (
    <ResponsiveDialog
      title={t("title")}
      description={t("description")}
      trigger={<Button variant="outline">{t("open")}</Button>}
      classNames={{ drawer: "[--drawer-content-height:80dvh]" }}
    />
  );
}
