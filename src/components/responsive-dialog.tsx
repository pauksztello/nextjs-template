"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import type { PropsWithChildren, ReactElement } from "react";
import { MobileSheet, SheetDoneButton } from "@/components/mobile-sheet";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useIsMobile } from "@/hooks/use-mobile";

type Props = PropsWithChildren<{
  title: string;
  description?: string;
  /** The button that opens it. Leave out when `open` is set from outside */
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onOpenChangeComplete?: (open: boolean) => void;
  classNames?: { dialog?: string; dialogHeader?: string };
}>;

/**
 * A dialog on larger screens and a MobileSheet on mobile: a tall sheet, or, opened from inside one, a screen that slides
 * in over it
 */
export function ResponsiveDialog({
  title,
  description,
  trigger,
  children,
  classNames,
  ...root
}: Props) {
  if (useIsMobile()) {
    return (
      <MobileSheet
        title={title}
        description={description}
        trigger={trigger}
        {...root}
      >
        {children}
      </MobileSheet>
    );
  }

  return (
    <Dialog {...root}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogContent className={classNames?.dialog}>
        <DialogHeader className={classNames?.dialogHeader}>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/** What goes between the header and the footer */
export function ResponsiveDialogBody({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-4", className)} {...props} />;
}

/**
 * The buttons at the bottom, the main one last. The dialog's footer bar starts with a Cancel button. The sheet has its
 * X or back button for that, so there the others sit right under the content.
 * For a dialog where you pick or edit, then save, use ResponsiveDialogSave
 */
export function ResponsiveDialogFooter({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const t = useTranslations("Dialog");

  if (useIsMobile()) {
    return (
      <div className={cn("flex flex-col gap-2", className)} {...props}>
        {children}
      </div>
    );
  }

  return (
    <DialogFooter className={className} {...props}>
      <DialogClose render={<Button variant="outline" />}>
        {t("cancel")}
      </DialogClose>
      {children}
    </DialogFooter>
  );
}

/** Saves what the dialog edits: a button in its footer, or on mobile the check mark at the top right */
export function ResponsiveDialogSave({
  label,
  pending,
  disabled,
  onClick,
}: React.ComponentProps<typeof SheetDoneButton>) {
  if (useIsMobile()) {
    return <SheetDoneButton {...{ label, pending, disabled, onClick }} />;
  }

  return (
    <ResponsiveDialogFooter>
      <Button type="button" onClick={onClick} disabled={disabled || pending}>
        {pending && <Spinner data-icon="inline-start" />}
        {label}
      </Button>
    </ResponsiveDialogFooter>
  );
}
