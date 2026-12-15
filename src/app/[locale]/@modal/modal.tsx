"use client";

import { type PropsWithChildren, useLayoutEffect, useState } from "react";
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
import { useRouter } from "@/i18n/navigation";

/**
 * Shows an intercepted route over the page the visitor came from, as a drawer on mobile.
 * Closing it goes back once its animation ends, which also takes its URL out of the address bar
 */
export default function Modal({
  title,
  children,
}: PropsWithChildren<{ title: string }>) {
  const router = useRouter();
  const isMobile = useIsMobile();

  const [open, setOpen] = useState(true);

  // Next keeps a hidden route's state. Reopen it on hide, so Forward shows it open again
  useLayoutEffect(() => () => setOpen(true), []);

  const onOpenChangeComplete = (open: boolean) => {
    if (!open) router.back();
  };

  if (isMobile) {
    return (
      <Drawer
        open={open}
        onOpenChange={setOpen}
        onOpenChangeComplete={onOpenChangeComplete}
        showSwipeHandle
      >
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
          </DrawerHeader>
          <div className="p-4">{children}</div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
