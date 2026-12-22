"use client";

import { type PropsWithChildren, type ReactElement, useId } from "react";
import { MobileSheet } from "@/components/mobile-sheet";
import {
  type SettingsPlace,
  useSettingsScreen,
} from "@/components/settings/settings-place";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * A place in settings: on mobile a screen that `trigger`, its row in the list of all settings, slides in. On larger
 * screens a section of its tab, with no row to open it. Its children are the same on both
 */
export function SettingsScreen({
  place,
  title,
  trigger,
  children,
}: PropsWithChildren<{
  place: SettingsPlace;
  title: string;
  trigger: ReactElement;
}>) {
  const screen = useSettingsScreen(place);

  if (useIsMobile()) {
    return (
      <MobileSheet title={title} trigger={trigger} {...screen}>
        {children}
      </MobileSheet>
    );
  }

  return <SettingsSection title={title}>{children}</SettingsSection>;
}

/** Groups of settings under a title, on larger screens. On mobile the screen has the title */
export function SettingsSection({
  title,
  children,
}: PropsWithChildren<{ title: string }>) {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className="px-(--inset) pb-4 font-semibold text-lg">
        {title}
      </h3>
      {children}
    </section>
  );
}
