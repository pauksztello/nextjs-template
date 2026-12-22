"use client";

import { useRender } from "@base-ui/react/use-render";
import { ArrowLeft01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import {
  createContext,
  type PropsWithChildren,
  type ReactElement,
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
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { WindowContent, windowTitleClassName } from "@/components/window";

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

/**
 * What a dialog is on mobile, after the iPhone's Settings: a tall sheet with an X at the top left. Inside another one,
 * it's a screen that slides in over it instead, with a back button there, so there's only ever one sheet.
 * How screens look and behave: docs/style-guide.md. Sizes are iOS 26's, measured in https://github.com/JarX-Concepts/react-native-platform-components/pull/193
 */
export function MobileSheet(props: Props) {
  return use(SheetContext) ? <SheetScreen {...props} /> : <Sheet {...props} />;
}

function Sheet({ title, description, trigger, children, ...root }: Props) {
  const t = useTranslations("Dialog");
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [screens, setScreens] = useState<string[]>([]);
  const covered = screens.length > 0;

  return (
    <Drawer {...root} hideSwipeHandle>
      {trigger && <DrawerTrigger render={trigger} />}
      <DrawerContent
        variant="grouped"
        // A percentage, not dvh: it leaves out the on-screen keyboard
        className="h-full max-h-[95%]"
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
              <WindowContent
                button={
                  <DrawerClose
                    aria-label={t("close")}
                    render={<Button variant="raised" size="icon" />}
                  >
                    <Icon icon={Cancel01Icon} />
                  </DrawerClose>
                }
                title={
                  <DrawerTitle className={windowTitleClassName}>
                    {title}
                  </DrawerTitle>
                }
                description={
                  description && (
                    <DrawerDescription className="text-pretty">
                      {description}
                    </DrawerDescription>
                  )
                }
              >
                {children}
              </WindowContent>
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
            <WindowContent
              button={
                <Button
                  variant="raised"
                  size="icon"
                  aria-label={t("back")}
                  onClick={() => setOpen(false)}
                >
                  <Icon icon={ArrowLeft01Icon} className="size-6" />
                </Button>
              }
              title={
                <h2 id={titleId} className={windowTitleClassName}>
                  {title}
                </h2>
              }
              description={description}
            >
              <ScreenOpenContext value={open}>{children}</ScreenOpenContext>
            </WindowContent>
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
  "absolute inset-0 flex flex-col outline-none transition-[translate,filter] duration-400 ease-apple motion-reduce:transition-none",
);

/** Under another screen: a little to the left and darker, as on the iPhone */
const coveredClassName = "-translate-x-1/4 brightness-90";
