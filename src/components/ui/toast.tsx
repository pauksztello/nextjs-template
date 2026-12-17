"use client";

import * as React from "react";
import { Toast as ToastPrimitive } from "@base-ui/react/toast";
import { cn } from "cn";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Icon } from "@/components/icon";
import {
  Cancel01Icon,
  InformationCircleIcon,
  Alert02Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";

const toast = ToastPrimitive.createToastManager();

function ToastProvider({ ...props }: ToastPrimitive.Provider.Props) {
  return <ToastPrimitive.Provider {...props} />;
}

function ToastPortal({ ...props }: ToastPrimitive.Portal.Props) {
  return <ToastPrimitive.Portal data-slot="toast-portal" {...props} />;
}

/** At most 88% of the screen wide: iOS 26 Safari seems to colour the area behind the Dynamic Island
 * only from fixed elements covering at least 90% of the width.
 * z-60 keeps toasts above dialogs and drawers (z-50) and their backdrops */
function ToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
  return (
    <ToastPrimitive.Viewport
      data-slot="toast-viewport"
      className={cn(
        "pointer-events-none fixed inset-x-[6vw] top-4 z-60 mx-auto w-auto max-w-sm outline-none sm:w-full",
        className,
      )}
      {...props}
    />
  );
}

/** Sits at the top center: stacks downward, enters and leaves through the top, swipes up or right to dismiss */
function Toast({
  className,
  swipeDirection = ["up", "right"],
  variant = "default",
  ...props
}: ToastPrimitive.Root.Props & {
  // pill: a dark capsule only as wide as its text, centred. The site's look, which ToastList uses
  variant?: "default" | "pill";
}) {
  return (
    <ToastPrimitive.Root
      data-slot="toast"
      data-variant={variant}
      swipeDirection={swipeDirection}
      className={cn(
        "group/toast pointer-events-auto absolute right-0 top-0 z-[calc(1000-var(--toast-index))] w-full origin-top rounded-2xl border bg-popover text-popover-foreground shadow-lg will-change-transform outline-none select-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
        "[--gap:0.75rem] [--height:var(--toast-frontmost-height,var(--toast-height))] [--offset-y:calc(var(--toast-offset-y)+calc(var(--toast-index)*var(--gap))+var(--toast-swipe-movement-y))] [--peek:0.75rem] [--scale:calc(max(0,1-(var(--toast-index)*0.1)))] [--shrink:calc(1-var(--scale))]",
        "h-(--height) [transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--toast-swipe-movement-y)+(var(--toast-index)*var(--peek))+(var(--shrink)*var(--height))))_scale(var(--scale))] [transition:transform_500ms_cubic-bezier(0.22,1,0.36,1),opacity_500ms,height_150ms]",
        "after:absolute after:bottom-full after:left-0 after:h-[calc(var(--gap)+1px)] after:w-full after:content-['']",
        "data-[variant=pill]:left-0 data-[variant=pill]:mx-auto data-[variant=pill]:w-fit data-[variant=pill]:max-w-full data-[variant=pill]:rounded-full data-[variant=pill]:border-0 data-[variant=pill]:bg-foreground data-[variant=pill]:text-background data-[variant=pill]:shadow-xl",
        "data-expanded:h-(--toast-height) data-expanded:[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--offset-y))]",
        "data-limited:opacity-0 data-starting-style:[transform:translateY(-150%)]",
        "[&[data-ending-style]:not([data-limited]):not([data-swipe-direction])]:[transform:translateY(-150%)]",
        "data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
        "data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]",
        "data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
        "data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
        "data-expanded:data-ending-style:data-[swipe-direction=down]:[transform:translateY(calc(var(--toast-swipe-movement-y)+150%))]",
        "data-expanded:data-ending-style:data-[swipe-direction=left]:[transform:translateX(calc(var(--toast-swipe-movement-x)-150%))_translateY(var(--offset-y))]",
        "data-expanded:data-ending-style:data-[swipe-direction=right]:[transform:translateX(calc(var(--toast-swipe-movement-x)+150%))_translateY(var(--offset-y))]",
        "data-expanded:data-ending-style:data-[swipe-direction=up]:[transform:translateY(calc(var(--toast-swipe-movement-y)-150%))]",
        className,
      )}
      {...props}
    />
  );
}

function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
  return (
    <ToastPrimitive.Content
      data-slot="toast-content"
      className={cn(
        "flex h-full items-center gap-3 overflow-hidden p-4 transition-opacity duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] data-behind:opacity-0 data-expanded:opacity-100",
        "group-data-[variant=pill]/toast:gap-2 group-data-[variant=pill]/toast:py-2.5 group-data-[variant=pill]/toast:pr-5 group-data-[variant=pill]/toast:pl-3",
        className,
      )}
      {...props}
    />
  );
}

function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
  return (
    <ToastPrimitive.Title
      data-slot="toast-title"
      className={cn("text-sm font-medium", className)}
      {...props}
    />
  );
}

function ToastDescription({
  className,
  ...props
}: ToastPrimitive.Description.Props) {
  return (
    <ToastPrimitive.Description
      data-slot="toast-description"
      className={cn(
        "text-sm text-muted-foreground group-data-[variant=pill]/toast:leading-snug group-data-[variant=pill]/toast:text-background/70",
        className,
      )}
      {...props}
    />
  );
}

function ToastAction({
  className,
  render = <Button variant="outline" size="sm" />,
  ...props
}: ToastPrimitive.Action.Props) {
  return (
    <ToastPrimitive.Action
      data-slot="toast-action"
      render={render}
      className={cn("shrink-0", className)}
      {...props}
    />
  );
}

function ToastClose({
  className,
  children,
  render = <Button variant="ghost" size="icon-sm" />,
  ...props
}: ToastPrimitive.Close.Props) {
  const t = useTranslations("Toast");

  return (
    <ToastPrimitive.Close
      data-slot="toast-close"
      aria-label={t("close")}
      render={render}
      className={cn(
        "relative shrink-0 text-muted-foreground after:absolute after:-inset-2 after:content-[''] hover:text-foreground",
        className,
      )}
      {...props}
    >
      {children ?? <Icon icon={Cancel01Icon} aria-hidden="true" />}
    </ToastPrimitive.Close>
  );
}

// The pill's icons: a small coloured disc with a mark in it, which reads on the pill's dark ground
const badges: Record<
  string,
  { icon: React.ComponentProps<typeof Icon>["icon"]; className: string }
> = {
  success: { icon: Tick02Icon, className: "bg-emerald-500 text-white" },
  error: { icon: Cancel01Icon, className: "bg-red-500 text-white" },
  warning: { icon: Alert02Icon, className: "bg-amber-400 text-black" },
  info: { icon: InformationCircleIcon, className: "bg-background/20" },
};

function ToastBadge({ type }: { type: string | undefined }) {
  if (type === "loading") {
    return <Spinner className="size-5 shrink-0" aria-hidden="true" />;
  }

  const badge = type ? badges[type] : undefined;
  if (!badge) return null;

  return (
    <span
      data-slot="toast-icon"
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full",
        badge.className,
      )}
    >
      <Icon
        icon={badge.icon}
        className="pointer-events-none size-3"
        strokeWidth={3}
        aria-hidden="true"
      />
    </span>
  );
}

/** Every toast the site shows, as a pill: no close button, as it goes by itself and swipes away */
function ToastList() {
  const { toasts } = ToastPrimitive.useToastManager();

  return toasts.map((toastItem) => (
    <Toast key={toastItem.id} toast={toastItem} variant="pill">
      <ToastContent>
        <ToastBadge type={toastItem.type} />
        <div className="flex min-w-0 flex-1 flex-col">
          <ToastTitle className="truncate" />
          <ToastDescription />
        </div>
        <ToastAction />
      </ToastContent>
    </Toast>
  ));
}

function Toaster({
  children,
  toastManager = toast,
  ...props
}: ToastPrimitive.Provider.Props) {
  return (
    <ToastProvider toastManager={toastManager} {...props}>
      {children}
      <ToastPortal>
        <ToastViewport>
          <ToastList />
        </ToastViewport>
      </ToastPortal>
    </ToastProvider>
  );
}

const createToastManager = ToastPrimitive.createToastManager;
const useToastManager = ToastPrimitive.useToastManager;

export {
  Toaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  createToastManager,
  toast,
  useToastManager,
};
