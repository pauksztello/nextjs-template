"use client";

import { useTranslations } from "next-intl";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";

/** Tabs `?settings=` can open. Any other value leaves the dialog closed */
const settingsTabs = ["account"] as const;

/** The settings tab open in the URL, or `null` while the dialog is closed. Set it to open one */
export function useSettingsTab() {
  return useQueryState("settings", parseAsStringLiteral(settingsTabs));
}

/** Opens while the URL has `?settings=<tab>`, as a drawer on mobile, and closing it takes the param out. Reads the URL, so render it inside `<Suspense>` */
export function SettingsDialog() {
  const t = useTranslations("SettingsDialog");
  const [tab, setTab] = useSettingsTab();
  const isMobile = useIsMobile();

  const open = tab !== null;
  const onOpenChange = (open: boolean) => {
    if (!open) setTab(null);
  };

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{t("title")}</DrawerTitle>
          </DrawerHeader>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}
