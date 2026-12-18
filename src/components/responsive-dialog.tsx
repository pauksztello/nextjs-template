"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import {
  createContext,
  type PropsWithChildren,
  type ReactElement,
  useContext,
  useState,
  useSyncExternalStore,
} from "react";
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

/** Whether the dialog around is a drawer, so its body and footer match the look it kept */
const IsDrawerContext = createContext<boolean | undefined>(undefined);

const subscribeToNothing = () => () => {};

/**
 * A dialog on larger screens and a drawer on mobile. Every drawer is one height, so one opened from another covers it
 * exactly, and a form that grows a step doesn't resize it. The footer sits at its bottom.
 *
 * It keeps the look it opened with until it has closed: swapping one for the other would remount everything inside,
 * so rotating a phone across the breakpoint would close it or reset its forms
 */
export function ResponsiveDialog({
  title,
  description,
  trigger,
  children,
  classNames,
  onOpenChange,
  onOpenChangeComplete,
  ...root
}: Props) {
  const isMobile = useIsMobile();
  // Hydration sees `false` for mobile, so the look is only kept from after it
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  // A trigger-opened one is open by its own state, so the look knows when it opens
  const [ownOpen, setOwnOpen] = useState(false);
  const open = root.open ?? ownOpen;
  const [keptIsDrawer, setKeptIsDrawer] = useState<boolean>();
  if (open && hydrated && keptIsDrawer === undefined) setKeptIsDrawer(isMobile);
  const isDrawer = keptIsDrawer ?? isMobile;

  const rootProps = {
    ...root,
    open,
    onOpenChange: (open: boolean) => {
      setOwnOpen(open);
      onOpenChange?.(open);
    },
    // After the closing animation, so the next opening picks the look for the width then
    onOpenChangeComplete: (open: boolean) => {
      if (!open) setKeptIsDrawer(undefined);
      onOpenChangeComplete?.(open);
    },
  };

  return (
    <IsDrawerContext value={isDrawer}>
      {isDrawer ? (
        <Drawer {...rootProps}>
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
      ) : (
        <Dialog {...rootProps}>
          {trigger && <DialogTrigger render={trigger} />}
          <DialogContent className={classNames?.dialog}>
            <DialogHeader className={classNames?.dialogHeader}>
              <DialogTitle>{title}</DialogTitle>
              {description && (
                <DialogDescription>{description}</DialogDescription>
              )}
            </DialogHeader>
            {children}
          </DialogContent>
        </Dialog>
      )}
    </IsDrawerContext>
  );
}

/** Whether the dialog around is a drawer: the look it kept since it opened, or the one for the width outside one */
export function useIsDrawer() {
  const isMobile = useIsMobile();
  return useContext(IsDrawerContext) ?? isMobile;
}

/** What goes between the header and the footer. The dialog has padding of its own, the drawer doesn't */
export function ResponsiveDialogBody({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const isDrawer = useIsDrawer();

  return (
    <div
      className={cn("flex flex-col gap-4", isDrawer && "p-4", className)}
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
  const isDrawer = useIsDrawer();
  const Footer = isDrawer ? DrawerFooter : DialogFooter;

  return (
    <Footer
      className={cn(isDrawer && "flex-col-reverse", className)}
      {...props}
    >
      {/* Also in the drawer: Base UI's Drawer.Close is Dialog.Close */}
      <DialogClose render={<Button variant="outline" />}>
        {t("cancel")}
      </DialogClose>
      {children}
    </Footer>
  );
}
