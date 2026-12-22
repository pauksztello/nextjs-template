"use client";

import { useTranslations } from "next-intl";
import { type ReactElement, useState, useTransition } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

/**
 * Asks one question before doing something, in an alert like the iPhone's. Closes once `onConfirm` is done, which handles
 * its own errors
 */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  destructive,
  onConfirm,
  trigger,
}: {
  /** The question, e.g. "Sign out of this device?" */
  title: string;
  /** Only what the title doesn't say, such as what's lost */
  description?: string;
  /** The verb from the title, e.g. "Sign out", never "OK" or "Yes" */
  confirmLabel: string;
  /** Makes that button red, for what deletes something */
  destructive?: boolean;
  onConfirm: () => Promise<unknown>;
  /** The button or row that opens it */
  trigger: ReactElement;
}) {
  const t = useTranslations("Dialog");
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      await onConfirm();
      setOpen(false);
    });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger render={trigger} />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>
            {t("cancel")}
          </AlertDialogCancel>
          <AlertDialogAction
            variant={destructive ? "destructive" : "default"}
            pending={isPending}
            onClick={confirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
