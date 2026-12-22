"use client";

import { Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import {
  createContext,
  type PropsWithChildren,
  type ReactElement,
  type ReactNode,
  use,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

/** What ResponsiveDialog takes, in each of its forms */
export type WindowProps = PropsWithChildren<{
  title: string;
  description?: string;
  /** The button or row that opens it. Leave out when `open` is set from outside */
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Once it has opened or closed. A screen inside a sheet tells only when it has closed */
  onOpenChangeComplete?: (open: boolean) => void;
}>;

/** The top right of the window around a component, where its DoneButton goes */
const DoneSlotContext = createContext<HTMLElement | null>(null);

/** What's in a window: its bar, then the content, which scrolls and spaces what's in it */
export function WindowContent({
  button,
  title,
  description,
  children,
}: PropsWithChildren<{
  /** The X or a back arrow */
  button: ReactNode;
  title: ReactNode;
  /** A WindowText */
  description?: ReactNode;
}>) {
  const [doneSlot, setDoneSlot] = useState<HTMLElement | null>(null);

  return (
    <>
      <WindowBar button={button} title={title} doneSlotRef={setDoneSlot} />
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain px-(--inset) pt-2 pb-[max(2rem,env(safe-area-inset-bottom))] md:pb-5">
        {description}
        <DoneSlotContext value={doneSlot}>{children}</DoneSlotContext>
      </div>
    </>
  );
}

/** `button` at the left, the title in the middle and Done at the right. Alone, for a window that lays out the rest itself, such as settings with their sidebar */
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
      <div className="text-balance text-center font-semibold text-base">
        {title}
      </div>
      <div ref={doneSlotRef} />
    </div>
  );
}

/** The X at the top left. Goes in the `render` of its kind of window's Close */
export function CloseButton(props: React.ComponentProps<typeof Button>) {
  const t = useTranslations("Dialog");

  return (
    <Button variant="raised" size="icon" aria-label={t("close")} {...props}>
      <Icon icon={Cancel01Icon} />
    </Button>
  );
}

/** Text straight on a window's grey, in line with the text in groups. With `error`, what went wrong, in red */
export function WindowText({
  error = false,
  ...props
}: Omit<React.ComponentProps<"p">, "className"> & { error?: boolean }) {
  return (
    <p
      role={error ? "alert" : undefined}
      className={cn(
        "text-pretty px-(--inset) text-sm",
        error ? "text-destructive" : "text-muted-foreground",
      )}
      {...props}
    />
  );
}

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
