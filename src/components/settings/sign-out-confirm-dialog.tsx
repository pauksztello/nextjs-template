"use client";

import { useTranslations } from "next-intl";
import { type ReactElement, useTransition } from "react";
import {
  ResponsiveDialog,
  ResponsiveDialogFooter,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";

/**
 * Asks before signing out, in a dialog or, on mobile, a drawer. Closes once `onConfirm` is done; signing out this
 * session renders the page again, signed out, which closes it anyway. A rejected `onConfirm`, as when the connection
 * drops, says signing out failed. Opened by `trigger`, or from outside with `open`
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
      await onConfirm().catch(() =>
        toast.add({ title: t("signOutFailed"), type: "error" }),
      );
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
        <Button disabled={isPending} onClick={confirm}>
          {isPending && <Spinner data-icon="inline-start" />}
          {t("signOut")}
        </Button>
      </ResponsiveDialogFooter>
    </ResponsiveDialog>
  );
}
