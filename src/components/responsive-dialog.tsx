"use client";

import { useRef } from "react";
import { MobileSheet } from "@/components/mobile-sheet";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  CloseButton,
  WindowContent,
  type WindowProps,
  WindowText,
} from "@/components/window";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Every window in the app but alerts, which are ConfirmDialog's: in the middle of larger screens, and on mobile a tall
 * sheet or, opened from inside one, a screen that slides in over it. Each opening starts over, as its children unmount
 * once it's closed
 */
export function ResponsiveDialog(props: WindowProps) {
  return useIsMobile() ? <MobileSheet {...props} /> : <Window {...props} />;
}

function Window({
  title,
  description,
  trigger,
  children,
  ...root
}: WindowProps) {
  const popup = useRef<HTMLDivElement>(null);

  return (
    <Dialog {...root}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogContent
        ref={popup}
        // Its field, ready to type in, before the X. Not on a tablet, where that would bring up the keyboard
        initialFocus={() =>
          matchMedia("(pointer: coarse)").matches ||
          (popup.current?.querySelector<HTMLElement>(
            "[data-slot=list-input]",
          ) ??
            true)
        }
      >
        <WindowContent
          button={<DialogClose render={<CloseButton />} />}
          title={<DialogTitle>{title}</DialogTitle>}
          description={
            description && (
              <DialogDescription render={<WindowText />}>
                {description}
              </DialogDescription>
            )
          }
        >
          {children}
        </WindowContent>
      </DialogContent>
    </Dialog>
  );
}
