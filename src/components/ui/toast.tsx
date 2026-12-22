"use client";

import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { Icon } from "@/components/icon";

const manager = ToastPrimitive.createToastManager();

const badges = {
  success: { icon: Tick02Icon, className: "bg-emerald-500" },
  error: { icon: Cancel01Icon, className: "bg-red-500" },
};

/** `toast.add` shows a short message at the top, from anywhere in the browser. It goes by itself */
const toast = {
  add: (options: { title: string; type: keyof typeof badges }) =>
    manager.add(options),
};

/** Dark capsules at the top centre. New ones cover older ones, which spread out under the mouse. Swipes up or right to dismiss */
function ToastList() {
  const { toasts } = ToastPrimitive.useToastManager();

  return toasts.map((item) => {
    const badge = badges[item.type as keyof typeof badges];
    return (
      <ToastPrimitive.Root
        key={item.id}
        toast={item}
        data-slot="toast"
        swipeDirection={["up", "right"]}
        className={cn(
          "pointer-events-auto absolute inset-x-0 top-0 z-[calc(1000-var(--toast-index))] mx-auto w-fit max-w-full origin-top rounded-3xl bg-foreground text-background shadow-2xl transition-[transform,opacity] duration-500 ease-apple will-change-transform outline-none select-none focus-visible:ring-2 focus-visible:ring-ring",
          "[--gap:0.75rem] [--offset-y:calc(var(--toast-offset-y)+var(--toast-index)*var(--gap)+var(--toast-swipe-movement-y))] [--scale:max(0,1-var(--toast-index)*0.1)]",
          // Behind the newest, each a little lower and smaller, and as tall as it
          "h-(--toast-frontmost-height,var(--toast-height)) transform-[translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)+var(--toast-index)*var(--gap)+(1-var(--scale))*var(--toast-frontmost-height,var(--toast-height))))_scale(var(--scale))]",
          "data-expanded:h-(--toast-height) data-expanded:transform-[translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]",
          // Fills the gap to the next one, so the mouse doesn't leave the stack between them
          "after:absolute after:inset-x-0 after:bottom-full after:h-[calc(var(--gap)+1px)]",
          "data-limited:opacity-0 data-starting-style:transform-[translateY(-150%)] data-ending-style:transform-[translateY(-150%)]",
          "data-ending-style:data-[swipe-direction=right]:transform-[translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
        )}
      >
        <ToastPrimitive.Content
          data-slot="toast-content"
          className="flex h-full items-center gap-2 overflow-hidden py-2.5 pr-5 pl-3 transition-opacity duration-250 data-behind:opacity-0 data-expanded:opacity-100"
        >
          <span
            className={cn(
              "flex size-5 shrink-0 items-center justify-center rounded-full text-white",
              badge.className,
            )}
          >
            <Icon icon={badge.icon} className="size-3" strokeWidth={3} />
          </span>
          <ToastPrimitive.Title
            data-slot="toast-title"
            className="min-w-0 font-medium text-sm"
          />
        </ToastPrimitive.Content>
      </ToastPrimitive.Root>
    );
  });
}

/** Where toasts show. Once, in the layout */
function Toaster() {
  return (
    <ToastPrimitive.Provider toastManager={manager}>
      <ToastPrimitive.Portal data-slot="toast-portal">
        {/* At most 88% of the screen wide: iOS 26 Safari seems to colour the area behind the Dynamic Island only from
            fixed elements covering at least 90% of the width. Above dialogs and drawers (z-50) and their backdrops */}
        <ToastPrimitive.Viewport
          data-slot="toast-viewport"
          className="pointer-events-none fixed inset-x-[6vw] top-4 z-60 mx-auto max-w-sm outline-none"
        >
          <ToastList />
        </ToastPrimitive.Viewport>
      </ToastPrimitive.Portal>
    </ToastPrimitive.Provider>
  );
}

export { Toaster, toast };
