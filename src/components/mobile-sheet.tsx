"use client";

import { useRender } from "@base-ui/react/use-render";
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons";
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
import {
  CloseButton,
  WindowContent,
  type WindowProps,
  WindowText,
} from "@/components/window";

/**
 * The layer a component is on: the sheet itself or one of its screens. A screen opened from it goes in there, after its
 * page, so it covers that page and leaves together with it. Undefined outside a sheet, null until the layer is rendered
 */
const LayerContext = createContext<HTMLElement | null | undefined>(undefined);

/**
 * ResponsiveDialog on mobile, after the iPhone's Settings: a tall sheet, or inside one a screen that slides in over it,
 * so there's only ever one sheet. Screens aren't Base UI dialogs of their own: a nested one switches off the sheet's
 * swipe or its room for the on-screen keyboard
 */
export function MobileSheet(props: WindowProps) {
  return use(LayerContext) === undefined ? (
    <Sheet {...props} />
  ) : (
    <SheetScreen {...props} />
  );
}

function Sheet({
  title,
  description,
  trigger,
  children,
  ...root
}: WindowProps) {
  const [layer, setLayer] = useState<HTMLElement | null>(null);

  return (
    <Drawer {...root}>
      {trigger && <DrawerTrigger render={trigger} />}
      <DrawerContent
        // The sheet, not its X. Or the screen on it, which a link opens together with the sheet
        initialFocus={() =>
          layer?.querySelector<HTMLElement>("[data-slot=screen]") ??
          layer?.closest<HTMLElement>("[role=dialog]") ??
          true
        }
      >
        {/* clip, not hidden: focusing a field on a screen that's sliding in would scroll a hidden one sideways */}
        <div ref={setLayer} className="relative min-h-0 flex-1 overflow-clip">
          <Page>
            <WindowContent
              button={<DrawerClose render={<CloseButton />} />}
              title={<DrawerTitle>{title}</DrawerTitle>}
              description={
                description && (
                  <DrawerDescription render={<WindowText />}>
                    {description}
                  </DrawerDescription>
                )
              }
            >
              <LayerContext value={layer}>{children}</LayerContext>
            </WindowContent>
          </Page>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

/** What a layer shows. Under an open screen it's a little to the left and darker, as on the iPhone, then hidden */
function Page({ children }: PropsWithChildren) {
  return (
    <div className="absolute inset-0 flex flex-col bg-grouped transition-[translate,filter,visibility] duration-400 ease-apple has-[~[data-open]]:pointer-events-none has-[~[data-open]]:invisible has-[~[data-open]]:-translate-x-1/4 has-[~[data-open]]:brightness-90">
      {children}
    </div>
  );
}

function SheetScreen({
  title,
  description,
  trigger,
  children,
  open: openProp,
  onOpenChange,
  onOpenChangeComplete,
}: WindowProps) {
  const layer = use(LayerContext);
  const [ownOpen, setOwnOpen] = useState(false);
  const open = openProp ?? ownOpen;
  // Rendered until it has slid out. One that's open from the start, from a link, doesn't slide in
  const [shown, setShown] = useState<false | "at once" | "sliding">(
    open && "at once",
  );
  if (open && !shown) setShown("sliding");

  const setOpen = (open: boolean) => {
    setOwnOpen(open);
    onOpenChange?.(open);
  };

  return (
    <>
      {trigger && (
        <ScreenTrigger render={trigger} onClick={() => setOpen(true)} />
      )}
      {shown &&
        layer &&
        createPortal(
          <Screen
            title={title}
            description={description}
            open={open}
            slidesIn={shown === "sliding"}
            onBack={() => setOpen(false)}
            onClosed={() => {
              setShown(false);
              onOpenChangeComplete?.(false);
            }}
          >
            {children}
          </Screen>,
          layer,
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

function Screen({
  title,
  description,
  open,
  slidesIn,
  onBack,
  onClosed,
  children,
}: Pick<WindowProps, "title" | "description" | "children"> & {
  open: boolean;
  slidesIn: boolean;
  onBack: () => void;
  /** Once it has slid out */
  onClosed: () => void;
}) {
  const t = useTranslations("Dialog");
  const titleId = useId();
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const ref = useRef<HTMLElement>(null);
  const [entered, setEntered] = useState(!slidesIn);
  const [openedFrom] = useState(() => document.activeElement);

  // Slides in: laid out off to the side first, then moved, before the browser paints.
  // Not with @starting-style, which Safari has only since 17.5
  useLayoutEffect(() => {
    ref.current?.getBoundingClientRect();
    setEntered(true);
  }, []);

  const finishClosing = useEffectEvent(() => {
    const under = ref.current?.parentElement;
    const target = under?.contains(openedFrom)
      ? openedFrom
      : // The screen or the sheet
        under?.closest("[tabindex]");
    onClosed();
    if (target instanceof HTMLElement) target.focus({ preventScroll: true });
  });

  useEffect(() => {
    const screen = ref.current;
    if (!screen) return;
    if (open) {
      // Not taken from a field that has it already
      if (!screen.contains(document.activeElement))
        screen.focus({ preventScroll: true });
      return;
    }
    let reopened = false;
    // None with reduced motion, so it's gone at once
    void Promise.allSettled(
      screen.getAnimations().map((animation) => animation.finished),
    ).then(() => !reopened && finishClosing());
    return () => {
      reopened = true;
    };
  }, [open]);

  return (
    <section
      ref={(element) => {
        ref.current = element;
        setLayer(element);
      }}
      data-slot="screen"
      tabIndex={-1}
      aria-labelledby={titleId}
      data-open={open || undefined}
      inert={!open}
      onKeyDown={(event) => {
        // Goes back instead of closing the sheet. An alert opened from here renders elsewhere, and handles its own
        if (
          event.key !== "Escape" ||
          !event.currentTarget.contains(event.target as Node)
        )
          return;
        event.stopPropagation();
        onBack();
      }}
      className={cn(
        "absolute inset-0 outline-none transition-[translate] duration-400 ease-apple",
        !(open && entered) && "translate-x-full",
      )}
    >
      <Page>
        <WindowContent
          button={
            <Button
              variant="raised"
              size="icon"
              aria-label={t("back")}
              onClick={onBack}
            >
              <Icon icon={ArrowLeft01Icon} className="size-6" />
            </Button>
          }
          title={<h2 id={titleId}>{title}</h2>}
          description={description && <WindowText>{description}</WindowText>}
        >
          <LayerContext value={layer}>{children}</LayerContext>
        </WindowContent>
      </Page>
    </section>
  );
}
