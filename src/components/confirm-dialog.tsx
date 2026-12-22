"use client";

import { useTranslations } from "next-intl";
import { type ReactElement, useState, useTransition } from "react";
import {
  ResponsiveDialog,
  ResponsiveDialogFooter,
} from "@/components/responsive-dialog";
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
import { Spinner } from "@/components/ui/spinner";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Asks one question before doing something: a dialog, or on mobile an alert like the iPhone's. Closes once `onConfirm`
 * is done, which handles its own errors. Opened by `trigger`, or from outside with `open`
 */
export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  destructive,
  onConfirm,
  trigger,
  open: openProp,
  onOpenChange,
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
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const t = useTranslations("Dialog");
  const isMobile = useIsMobile();
  const [ownOpen, setOwnOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const open = openProp ?? ownOpen;

  const setOpen = (open: boolean) => {
    setOwnOpen(open);
    onOpenChange?.(open);
  };

  const confirm = () =>
    startTransition(async () => {
      await onConfirm();
      setOpen(false);
    });

  const confirmButton = (
    <AlertDialogAction
      variant={destructive ? "destructive" : "default"}
      disabled={isPending}
      onClick={confirm}
    >
      {isPending && <Spinner data-icon="inline-start" />}
      {confirmLabel}
    </AlertDialogAction>
  );

  if (!isMobile) {
    return (
      <ResponsiveDialog
        title={title}
        description={description}
        trigger={trigger}
        open={open}
        onOpenChange={setOpen}
      >
        <ResponsiveDialogFooter>{confirmButton}</ResponsiveDialogFooter>
      </ResponsiveDialog>
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      {trigger && <AlertDialogTrigger render={trigger} />}
      <AlertDialogContent variant="mobile">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          )}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel variant="secondary" disabled={isPending}>
            {t("cancel")}
          </AlertDialogCancel>
          {confirmButton}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
