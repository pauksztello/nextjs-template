"use client";

import { useHotkey } from "@tanstack/react-hotkeys";
import { useTranslations } from "next-intl";
import { type PropsWithChildren, useState } from "react";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { PrivacySettingsDialog } from "@/components/settings/privacy-settings-dialog";
import {
  closeSettings,
  openSettings,
  SettingsPlaceContext,
  settingsHotkey,
  useSettingsPlace,
} from "@/components/settings/settings-place";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Opens while the URL has `?settings=<place>`. On mobile it's a sheet with one list of all settings, and a screen for
 * each other place, except `consent`, which is the PrivacySettingsDialog. On larger screens it's a large window.
 * `children` are the SettingsContent, which lays out either. Reads the URL, so render it inside `<Suspense>`
 */
export function SettingsDialog({ children }: PropsWithChildren) {
  const t = useTranslations("SettingsDialog");
  const place = useSettingsPlace();
  const isMobile = useIsMobile();

  const open = place !== null;
  useHotkey(settingsHotkey, () => openSettings("all"), {
    enabled: !open,
  });
  // Kept while it closes, so what's in it stays
  const [lastPlace, setLastPlace] = useState(place);
  if (place && place !== lastPlace) setLastPlace(place);
  const onOpenChange = (open: boolean) => {
    if (!open) closeSettings();
  };
  const content = (
    <SettingsPlaceContext value={lastPlace}>{children}</SettingsPlaceContext>
  );

  if (isMobile) {
    return (
      <>
        <ResponsiveDialog
          title={t("title")}
          open={open && place !== "consent"}
          onOpenChange={onOpenChange}
        >
          {content}
        </ResponsiveDialog>
        <PrivacySettingsDialog />
      </>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* One height for every tab, so switching doesn't resize it */}
      <DialogContent className="h-[min(44rem,85dvh)] max-w-4xl">
        {content}
      </DialogContent>
    </Dialog>
  );
}
