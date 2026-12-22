"use client";

import { useRender } from "@base-ui/react/use-render";
import {
  ArrowLeft01Icon,
  Cancel01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import {
  createContext,
  type PropsWithChildren,
  type ReactElement,
  type ReactNode,
  use,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icon";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";

type Props = PropsWithChildren<{
  title: string;
  description?: string;
  /** The button that opens it. Leave out when `open` is set from outside */
  trigger?: ReactElement;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onOpenChangeComplete?: (open: boolean) => void;
}>;

/** The sheet around a component: where its screens go, and the ids of the open ones, the last on top */
const SheetContext = createContext<{
  container: HTMLElement | null;
  screens: string[];
  setScreens: React.Dispatch<React.SetStateAction<string[]>>;
} | null>(null);

/** Whether the screen around a component is open. One opened from a screen leaves together with it, as when Back closes the lower one */
const ScreenOpenContext = createContext(true);

/** The top right of the screen around a component, where its SheetDoneButton goes */
const DoneSlotContext = createContext<HTMLElement | null>(null);

/**
 * What a dialog is on mobile, after the iPhone's Settings: a tall sheet with an X at the top left. Inside another one,
 * it's a screen that slides in over it instead, with a back button there, so there's only ever one sheet.
 * How screens look and behave: docs/mobile-style-guide.md. Sizes are iOS 26's, measured in https://github.com/JarX-Concepts/react-native-platform-components/pull/193
 */
export function MobileSheet(props: Props) {
  return use(SheetContext) ? <SheetScreen {...props} /> : <Sheet {...props} />;
}

function Sheet({ title, description, trigger, children, ...root }: Props) {
  const t = useTranslations("Dialog");
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [screens, setScreens] = useState<string[]>([]);
  const covered = screens.length > 0;
  const [doneSlot, setDoneSlot] = useState<HTMLElement | null>(null);

  return (
    <Drawer {...root} hideSwipeHandle>
      {trigger && <DrawerTrigger render={trigger} />}
      <DrawerContent
        variant="grouped"
        className={cn(
          // Percentages, not dvh: they leave out the on-screen keyboard
          // --inset: from the sheet's sides to the groups, and from a group's to its text. Wider on the large iPhones
          "[--inset:1rem] min-[410px]:[--inset:1.25rem]",
          "h-full max-h-[95%] [corner-shape:round] data-[swipe-direction=down]:rounded-t-[38px] [&>*]:[corner-shape:round]",
        )}
      >
        <SheetContext value={{ container, screens, setScreens }}>
          {/* clip, not hidden: focusing a field on a screen that's sliding in would scroll a hidden one sideways */}
          <div
            ref={setContainer}
            className="relative min-h-0 flex-1 overflow-clip"
          >
            <div
              inert={covered}
              className={cn(screenClassName, covered && coveredClassName)}
            >
              <TopBar
                doneSlotRef={setDoneSlot}
                button={
                  <DrawerClose
                    aria-label={t("close")}
                    className={barButtonClassName}
                  >
                    <Icon icon={Cancel01Icon} className="size-5" />
                  </DrawerClose>
                }
              >
                <DrawerTitle className={titleClassName}>{title}</DrawerTitle>
              </TopBar>
              <ScreenBody>
                {description && (
                  <DrawerDescription className={descriptionClassName}>
                    {description}
                  </DrawerDescription>
                )}
                <DoneSlotContext value={doneSlot}>{children}</DoneSlotContext>
              </ScreenBody>
            </div>
          </div>
        </SheetContext>
      </DrawerContent>
    </Drawer>
  );
}

/** A screen in the sheet around it. Mounted from opening until it has slid out, so each opening starts over */
function SheetScreen({
  title,
  description,
  trigger,
  children,
  open: openProp,
  onOpenChange,
  onOpenChangeComplete,
}: Props) {
  const t = useTranslations("Dialog");
  const sheet = use(SheetContext);
  if (!sheet) throw new Error("SheetScreen must be used within a Sheet.");
  const { container, screens, setScreens } = sheet;

  const id = useId();
  const titleId = useId();
  const [doneSlot, setDoneSlot] = useState<HTMLElement | null>(null);
  const screen = useRef<HTMLElement>(null);
  const [ownOpen, setOwnOpen] = useState(false);
  const parentOpen = use(ScreenOpenContext);
  const open = (openProp ?? ownOpen) && parentOpen;
  const [mounted, setMounted] = useState(open);
  // One that's open as the sheet opens, from a link, is there from the start: the sheet has no container yet
  const [entered, setEntered] = useState(open && !container);
  const [returnFocusTo, setReturnFocusTo] = useState(() =>
    open && container ? document.activeElement : null,
  );

  if (open && !mounted) {
    setMounted(true);
    // Now, before a field with autoFocus takes it
    setReturnFocusTo(document.activeElement);
  }

  const setOpen = (open: boolean) => {
    // Fields save when they lose focus, which a tap on a button doesn't take from them on iOS
    if (!open && document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    setOwnOpen(open);
    onOpenChange?.(open);
  };

  // Slides in: laid out off to the side first, then moved, before the browser paints.
  // Not with @starting-style, which Safari has only since 17.5
  useLayoutEffect(() => {
    if (!open || !mounted || entered || !screen.current) return;
    screen.current.getBoundingClientRect();
    setEntered(true);
  }, [open, mounted, entered]);

  useLayoutEffect(() => {
    if (!open) return;
    setScreens((screens) => [...screens, id]);
    return () => setScreens((screens) => screens.filter((it) => it !== id));
  }, [open, id, setScreens]);

  const onClosed = useEffectEvent(() => {
    // A menu's item is gone by now, so then it's the screen under this one
    const target = returnFocusTo?.isConnected
      ? returnFocusTo
      : screen.current?.previousElementSibling;
    setMounted(false);
    setEntered(false);
    if (target instanceof HTMLElement) target.focus({ preventScroll: true });
    onOpenChangeComplete?.(false);
  });

  useEffect(() => {
    const element = screen.current;
    // Without a container yet, there's no screen
    if (!element || !container) return;
    if (open) {
      if (!element.contains(document.activeElement))
        element.focus({ preventScroll: true });
      return;
    }
    let reopened = false;
    // None with reduced motion, so it's gone at once
    Promise.allSettled(
      element.getAnimations().map((animation) => animation.finished),
    ).then(() => !reopened && onClosed());
    return () => {
      reopened = true;
    };
  }, [open, container]);

  const covered = open && screens.includes(id) && screens.at(-1) !== id;

  return (
    <>
      {trigger && (
        <ScreenTrigger render={trigger} onClick={() => setOpen(true)} />
      )}
      {mounted &&
        container &&
        createPortal(
          <section
            ref={screen}
            aria-labelledby={titleId}
            tabIndex={-1}
            inert={covered || !open}
            onKeyDown={(event) => {
              // Goes back instead of closing the sheet. A menu opened from here renders elsewhere, and handles its own
              if (
                event.key !== "Escape" ||
                !event.currentTarget.contains(event.target as Node)
              )
                return;
              event.stopPropagation();
              setOpen(false);
            }}
            className={cn(
              screenClassName,
              covered && coveredClassName,
              !(open && entered) && "translate-x-full",
            )}
          >
            <TopBar
              doneSlotRef={setDoneSlot}
              button={
                <button
                  type="button"
                  aria-label={t("back")}
                  onClick={() => setOpen(false)}
                  className={barButtonClassName}
                >
                  <Icon icon={ArrowLeft01Icon} className="size-6" />
                </button>
              }
            >
              <h2 id={titleId} className={titleClassName}>
                {title}
              </h2>
            </TopBar>
            <ScreenBody>
              {description && (
                <p className={descriptionClassName}>{description}</p>
              )}
              <ScreenOpenContext value={open}>
                <DoneSlotContext value={doneSlot}>{children}</DoneSlotContext>
              </ScreenOpenContext>
            </ScreenBody>
          </section>,
          container,
        )}
    </>
  );
}

function ScreenTrigger({
  render,
  onClick,
}: {
  render: ReactElement;
  onClick: () => void;
}) {
  return useRender({ render, props: { onClick } });
}

const screenClassName = cn(
  "bg-(--drawer-bleed-background)",
  "absolute inset-0 flex flex-col outline-none transition-[translate,filter] duration-400 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
);

/** Under another screen: a little to the left and darker, as on the iPhone */
const coveredClassName = "-translate-x-1/4 brightness-90";

const barButtonClassName =
  "flex size-11 items-center justify-center rounded-full bg-popover outline-none active:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50";

const titleClassName =
  "text-center text-[1.0625rem] leading-tight font-semibold text-balance";

const descriptionClassName =
  "px-(--inset) text-[0.9375rem] leading-snug text-muted-foreground text-pretty";

/** Whether a component is on a MobileSheet, for what's also on pages, such as the sign-in form */
export function useInMobileSheet() {
  return use(SheetContext) !== null;
}

/** The check mark at the top right of its screen, which saves and closes it. For a screen where you pick or edit, then save */
export function SheetDoneButton({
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
      <button
        type="button"
        aria-label={label}
        disabled={disabled || pending}
        onClick={onClick}
        className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground outline-none active:bg-primary/80 focus-visible:ring-3 focus-visible:ring-ring/50 disabled:bg-popover disabled:text-muted-foreground/50"
      >
        {pending ? (
          <Spinner className="size-5 text-muted-foreground" />
        ) : (
          <Icon icon={Tick02Icon} className="size-6" />
        )}
      </button>,
      slot,
    )
  );
}

/** The button at the top left, the title in the middle and a place for Done at the top right, the same on every screen */
function TopBar({
  button,
  doneSlotRef,
  children,
}: PropsWithChildren<{
  button: ReactNode;
  doneSlotRef: React.Ref<HTMLDivElement>;
}>) {
  return (
    <div className="grid shrink-0 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2 px-(--inset) pt-4 pb-3">
      {button}
      {children}
      <div ref={doneSlotRef} />
    </div>
  );
}

function ScreenBody({ children }: PropsWithChildren) {
  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-(--inset) pt-2 pb-[max(2rem,env(safe-area-inset-bottom))]",
        // Text fields and code boxes on the surface look like the groups' rows
        "**:data-[slot=input]:h-13 **:data-[slot=input]:rounded-full **:data-[slot=input]:border-transparent **:data-[slot=input]:bg-popover **:data-[slot=input]:px-4 **:data-[slot=input]:text-[1.0625rem]",
        "**:data-[slot=input-otp]:w-full **:data-[slot=input-otp-group]:w-full **:data-[slot=input-otp-slot]:h-13 **:data-[slot=input-otp-slot]:w-auto **:data-[slot=input-otp-slot]:min-w-0 **:data-[slot=input-otp-slot]:flex-1 **:data-[slot=input-otp-slot]:border-transparent **:data-[slot=input-otp-slot]:bg-popover **:data-[slot=input-otp-slot]:text-xl",
        "**:data-[slot=field-label]:px-(--inset) **:data-[slot=field-description]:px-(--inset) **:data-[slot=field-error]:px-(--inset)",
        // What blends in with the page's background blends in with the sheet's grey: the "or" on a line. The gap in a glyph's ring, with its group
        "not-dark:**:data-[slot=field-separator-content]:bg-muted **:data-[slot=radio-group-item]:ring-offset-popover",
        // Every button is a large capsule
        "**:data-[slot=button]:h-13 **:data-[slot=button]:rounded-full **:data-[slot=button]:text-[1.0625rem]",
      )}
    >
      {children}
    </div>
  );
}
