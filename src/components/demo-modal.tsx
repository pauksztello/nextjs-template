"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";

/** Placeholder to try the dialog, and the drawer on mobile. Delete when no longer needed */
export function DemoModal() {
  const t = useTranslations("DemoModal");
  const isMobile = useIsMobile();
  const trigger = <Button variant="outline" size="sm" />;

  if (isMobile) {
    return (
      <Drawer showSwipeHandle>
        <DrawerTrigger render={trigger}>{t("open")}</DrawerTrigger>
        <DrawerContent className="[--drawer-content-height:80dvh]">
          <DrawerHeader className="pb-4">
            <DrawerTitle>{t("title")}</DrawerTitle>
            <DrawerDescription>{t("description")}</DrawerDescription>
          </DrawerHeader>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog>
      <DialogTrigger render={trigger}>{t("open")}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  );
}
