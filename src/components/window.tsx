"use client";

import { Tick02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import {
  createContext,
  type PropsWithChildren,
  type ReactNode,
  use,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/** The top right of the window around a component, where its DoneButton goes */
const DoneSlotContext = createContext<HTMLElement | null>(null);

/**
 * What's in a window, the same in the sheet on mobile and the window on larger screens: a bar with `button`, the X or a
 * back arrow, at the left, the title in the middle and Done at the right, then the content, which scrolls.
 * Open one with ResponsiveDialog. How windows look and behave: docs/style-guide.md
 */
export function WindowContent({
  button,
  title,
  description,
  children,
}: PropsWithChildren<{
  button: ReactNode;
  /** The title element, with windowTitleClassName */
  title: ReactNode;
  description?: ReactNode;
}>) {
  const [doneSlot, setDoneSlot] = useState<HTMLElement | null>(null);

  return (
    <>
      <WindowBar button={button} title={title} doneSlotRef={setDoneSlot} />
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-(--inset) pt-2 pb-[max(2rem,env(safe-area-inset-bottom))] md:pb-5">
        {description && (
          <div className="px-(--inset) text-pretty text-muted-foreground text-sm">
            {description}
          </div>
        )}
        <DoneSlotContext value={doneSlot}>{children}</DoneSlotContext>
      </div>
    </>
  );
}

/** The bar alone, for a window that lays out the rest itself, such as settings with their sidebar */
export function WindowBar({
  button,
  title,
  doneSlotRef,
  className,
}: {
  button: ReactNode;
  title: ReactNode;
  doneSlotRef?: React.Ref<HTMLDivElement>;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid shrink-0 grid-cols-[var(--control)_minmax(0,1fr)_var(--control)] items-center gap-2 px-(--inset) pt-4 pb-3",
        className,
      )}
    >
      {button}
      {title}
      <div ref={doneSlotRef} />
    </div>
  );
}

export const windowTitleClassName =
  "text-balance text-center font-semibold text-base";

/** The check mark at the top right of its window, which saves and closes it. For one where you pick or edit, then save */
export function DoneButton({
  label,
  pending,
  disabled,
  onClick,
}: {
  /** For screen readers, e.g. "Save" */
  label: string;
  pending: boolean;
  /** While there's nothing to save */
  disabled: boolean;
  onClick: () => void;
}) {
  const slot = use(DoneSlotContext);

  return (
    slot &&
    createPortal(
      <Button
        size="icon"
        // Turns from white to filled once there's something to save
        variant={disabled ? "raised" : "default"}
        aria-label={label}
        disabled={disabled || pending}
        onClick={onClick}
      >
        {pending ? <Spinner /> : <Icon icon={Tick02Icon} />}
      </Button>,
      slot,
    )
  );
}
