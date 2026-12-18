"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import type { PropsWithChildren, ReactElement } from "react";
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
  classNames?: { dialog?: string; dialogHeader?: string };
}>;

/**
 * A dialog on larger screens and a drawer on mobile. Every drawer is one height, so one opened from another covers it
 * exactly, and a form that grows a step doesn't resize it. The footer sits at its bottom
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
      <Drawer {...root}>
        {trigger && <DrawerTrigger render={trigger} />}
        <DrawerContent className="h-[80dvh]">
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

/** What goes between the header and the footer. The dialog has padding of its own, the drawer doesn't */
export function ResponsiveDialogBody({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn("flex flex-col gap-4 max-md:p-4", className)}
      {...props}
    />
  );
}

/**
 * The buttons at the bottom, after a Cancel button: the dialog's footer bar, or the drawer's footer. The main button
 * goes last: on the right in the dialog, and on top in the drawer, as the dialog's footer also stacks on small screens
 */
export function ResponsiveDialogFooter({
  className,
  children,
  ...props
}: React.ComponentProps<"div">) {
  const t = useTranslations("Dialog");
  const isMobile = useIsMobile();
  const Footer = isMobile ? DrawerFooter : DialogFooter;
  const Close = isMobile ? DrawerClose : DialogClose;

  return (
    <Footer
      className={cn(isMobile && "flex-col-reverse", className)}
      {...props}
    >
      <Close render={<Button variant="outline" />}>{t("cancel")}</Close>
      {children}
    </Footer>
  );
}
