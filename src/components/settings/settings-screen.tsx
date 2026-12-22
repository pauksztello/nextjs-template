"use client";

import { type PropsWithChildren, type ReactElement, useId } from "react";
import { ListButtonRow } from "@/components/list-group";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import {
  type SettingsPlace,
  useSettingsScreen,
} from "@/components/settings/settings-place";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * A place in settings. On mobile a row in the list of all settings, which opens the place as a screen. On larger screens
 * a section of its tab, under its title. Its children are the same on both
 */
export function SettingsScreen({
  place,
  title,
  icon,
  tile,
  value,
  row,
  children,
}: PropsWithChildren<{
  place: SettingsPlace;
  title: string;
  /** In place of the row made of `title` and the row's own `icon`, `tile` and `value` */
  row?: ReactElement;
}> &
  Pick<React.ComponentProps<typeof ListButtonRow>, "icon" | "tile" | "value">) {
  const screen = useSettingsScreen(place);
  const titleId = useId();

  if (useIsMobile()) {
    return (
      <ResponsiveDialog
        title={title}
        trigger={
          row ?? (
            <ListButtonRow
              icon={icon}
              tile={tile}
              label={title}
              value={value}
              chevron
            />
          )
        }
        {...screen}
      >
        {children}
      </ResponsiveDialog>
    );
  }

  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className="px-(--inset) pb-4 font-semibold text-lg">
        {title}
      </h3>
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  );
}
