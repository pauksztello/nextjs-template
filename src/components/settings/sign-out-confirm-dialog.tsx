"use client";

import { useTranslations } from "next-intl";
import { type ReactElement, useTransition } from "react";
import {
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogFooter,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/**
 * Asks before signing out, in a dialog or, on mobile, a drawer. Closes once `onConfirm` is done; signing out this
 * session renders the page again, signed out, which closes it anyway. Opened by `trigger`, or from outside with `open`
 */
export function SignOutConfirmDialog({
  title,
  description,
  onConfirm,
  trigger,
  open,
  onOpenChange,
}: {
  title: string;
  description: string;
  onConfirm: () => Promise<unknown>;
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const t = useTranslations("SessionsSettings");
  const [isPending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      await onConfirm();
      onOpenChange?.(false);
    });

  return (
    <ResponsiveDialog
      title={title}
      description={description}
      trigger={trigger}
      open={open}
      onOpenChange={onOpenChange}
    >
      <ResponsiveDialogFooter>
        <ResponsiveDialogClose render={<Button variant="outline" />}>
          {t("cancel")}
        </ResponsiveDialogClose>
        <Button disabled={isPending} onClick={confirm}>
          {isPending && <Spinner data-icon="inline-start" />}
          {t("signOut")}
        </Button>
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  );
}
