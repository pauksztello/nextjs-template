"use client";

import { cn } from "cn";
import type { PropsWithChildren, ReactElement } from "react";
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
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";

type Props = PropsWithChildren<{
  title: string;
  description?: string;
  /** The button that opens it. Leave out when `open` is set from outside */
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onOpenChangeComplete?: (open: boolean) => void;
  classNames?: { dialog?: string; dialogHeader?: string; drawer?: string };
}>;

/** A dialog on larger screens and a drawer on mobile */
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
      <Drawer {...root}>
        {trigger && <DrawerTrigger render={trigger} />}
        <DrawerContent className={classNames?.drawer}>
          <DrawerHeader>
            <DrawerTitle>{title}</DrawerTitle>
            {description && (
              <DrawerDescription>{description}</DrawerDescription>
            )}
          </DrawerHeader>
          {children}
        </DrawerContent>
      </Drawer>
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

/**
 * The buttons at the bottom: the dialog's footer bar, or the drawer's footer. Put the main button last:
 * on the right in the dialog, and on top in the drawer, as the dialog's footer also stacks on small screens
 */
export function ResponsiveDialogFooter({
  className,
  ...props
}: React.ComponentProps<typeof DialogFooter>) {
  if (useIsMobile()) {
    return (
      <DrawerFooter className={cn("flex-col-reverse", className)} {...props} />
    );
  }
  return <DialogFooter className={className} {...props} />;
}

/** Closes the dialog or drawer it's in, e.g. a Cancel button: `<ResponsiveDialogClose render={<Button />}>` */
export function ResponsiveDialogClose(
  props: React.ComponentProps<typeof DialogClose>,
) {
  const Close = useIsMobile() ? DrawerClose : DialogClose;
  return <Close {...props} />;
}
