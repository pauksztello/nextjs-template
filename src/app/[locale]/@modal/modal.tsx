"use client";

import { type PropsWithChildren, useLayoutEffect, useState } from "react";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
} from "@/components/responsive-dialog";
import { useRouter } from "@/i18n/navigation";

/**
 * Shows an intercepted route over the page the visitor came from.
 * Closing it goes back once its animation ends, which also takes its URL out of the address bar
 */
export default function Modal({
  title,
  children,
}: PropsWithChildren<{ title: string }>) {
  const router = useRouter();
  const [open, setOpen] = useState(true);

  // Next keeps a hidden route's state. Reopen it on hide, so Forward shows it open again
  useLayoutEffect(() => () => setOpen(true), []);

  return (
    <ResponsiveDialog
      title={title}
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(open) => {
        if (!open) router.back();
      }}
    >
      <ResponsiveDialogBody>{children}</ResponsiveDialogBody>
    </ResponsiveDialog>
  );
}
