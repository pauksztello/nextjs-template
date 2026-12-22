import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { cn } from "cn";

/** A sheet that comes up from the bottom and swipes down to close */
function Drawer({ ...props }: DrawerPrimitive.Root.Props) {
  return <DrawerPrimitive.Root data-slot="drawer" {...props} />;
}

function DrawerTrigger({ ...props }: DrawerPrimitive.Trigger.Props) {
  return <DrawerPrimitive.Trigger data-slot="drawer-trigger" {...props} />;
}

function DrawerClose({ ...props }: DrawerPrimitive.Close.Props) {
  return <DrawerPrimitive.Close data-slot="drawer-close" {...props} />;
}

function DrawerOverlay({
  className,
  ...props
}: DrawerPrimitive.Backdrop.Props) {
  return (
    <DrawerPrimitive.Backdrop
      data-slot="drawer-overlay"
      className={cn(
        "fixed inset-0 z-50 min-h-dvh bg-black/10 opacity-[calc(1-var(--drawer-swipe-progress))] backdrop-blur-xs transition-opacity duration-450 ease-apple select-none data-ending-style:pointer-events-none data-ending-style:opacity-0 data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)] data-starting-style:opacity-0 data-swiping:duration-0 supports-[-webkit-touch-callout:none]:absolute",
        className,
      )}
      {...props}
    />
  );
}

/** Its height leaves out the on-screen keyboard, which `dvh` doesn't */
function DrawerContent({
  className,
  children,
  ...props
}: DrawerPrimitive.Popup.Props) {
  return (
    <DrawerPrimitive.Portal data-slot="drawer-portal">
      <DrawerOverlay />
      <DrawerPrimitive.VirtualKeyboardProvider>
        <DrawerPrimitive.Viewport
          data-slot="drawer-viewport"
          // The strip at the bottom (after:) is behind the sheet while it slides, and Safari tints its bottom bar with it
          className="fixed inset-0 z-50 flex flex-col justify-end pb-(--drawer-keyboard-inset,0px) select-none after:pointer-events-none after:fixed after:inset-x-0 after:bottom-0 after:h-[calc(3rem+var(--drawer-keyboard-inset,0px))] after:bg-grouped data-closed:after:opacity-0"
        >
          <DrawerPrimitive.Popup
            data-slot="drawer-popup"
            className={cn(
              "group/drawer-popup relative z-50 flex h-[95%] min-h-0 transform-[translateY(var(--drawer-swipe-movement-y))] flex-col rounded-t-(--radius-window) border-t bg-grouped text-base text-foreground transition-transform duration-450 ease-apple will-change-transform outline-none data-ending-style:transform-[translateY(calc(100%+2px))] data-ending-style:duration-[calc(var(--drawer-swipe-strength)*400ms)] data-starting-style:transform-[translateY(calc(100%+2px))] data-swiping:duration-0 data-ending-style:data-swiping:duration-[calc(var(--drawer-swipe-strength)*400ms)]",
              // More of the sheet below the screen, for when it's pulled up
              "after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-12 after:bg-grouped",
              className,
            )}
            {...props}
          >
            <DrawerPrimitive.Content
              data-slot="drawer-content"
              className="flex min-h-0 flex-1 flex-col overflow-hidden overscroll-contain rounded-[inherit] select-text group-data-swiping/drawer-popup:select-none"
            >
              {children}
            </DrawerPrimitive.Content>
          </DrawerPrimitive.Popup>
        </DrawerPrimitive.Viewport>
      </DrawerPrimitive.VirtualKeyboardProvider>
    </DrawerPrimitive.Portal>
  );
}

function DrawerTitle({ ...props }: DrawerPrimitive.Title.Props) {
  return <DrawerPrimitive.Title data-slot="drawer-title" {...props} />;
}

function DrawerDescription({ ...props }: DrawerPrimitive.Description.Props) {
  return (
    <DrawerPrimitive.Description data-slot="drawer-description" {...props} />
  );
}

export {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
};
