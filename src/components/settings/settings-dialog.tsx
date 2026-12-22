"use client";

import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { IconTile } from "@/components/list-group";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import {
  LanguageList,
  ThemeGroup,
} from "@/components/settings/appearance-settings";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import {
  closeSettings,
  followHistory,
  type SettingsPlace,
  SettingsPlaceContext,
  switchSettings,
  useSettingsPlace,
} from "@/components/settings/settings-place";
import { SettingsSection } from "@/components/settings/settings-screen";
import { settingsTiles } from "@/components/settings/settings-tiles";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WindowBar, windowTitleClassName } from "@/components/window";
import { useIsMobile } from "@/hooks/use-mobile";

const settingsTabs = ["account", "appearance", "privacy"] as const;
type SettingsTab = (typeof settingsTabs)[number];

/** The tab each place is in, on larger screens */
const tabOf: Record<SettingsPlace, SettingsTab> = {
  account: "account",
  profile: "account",
  "sign-in-methods": "account",
  devices: "account",
  appearance: "appearance",
  language: "appearance",
  privacy: "privacy",
  consent: "privacy",
};

/**
 * Opens while the URL has `?settings=<place>`. On mobile it's a sheet with one list of all settings, which `account`
 * lays out, and a screen for each other place, except `consent`, which is a sheet of its own. On larger screens it's a
 * window with a sidebar. Reads the URL, so render it inside `<Suspense>`. `account` is the Account tab's content, rendered on the server since it needs the signed-in user
 */
export function SettingsDialog({ account }: { account: React.ReactNode }) {
  const t = useTranslations("SettingsDialog");
  const tDialog = useTranslations("Dialog");
  const tAppearance = useTranslations("AppearanceSettings");
  const place = useSettingsPlace();
  const isMobile = useIsMobile();
  const panels: Record<SettingsTab, React.ReactNode> = {
    account,
    appearance: (
      <SettingsSection title={t("appearance")}>
        <div className="flex flex-col gap-7">
          <ThemeGroup />
          <LanguageList header={tAppearance("language")} />
        </div>
      </SettingsSection>
    ),
    privacy: (
      <SettingsSection title={t("privacy")}>
        <PrivacySettings />
      </SettingsSection>
    ),
  };

  useEffect(() => {
    window.addEventListener("popstate", followHistory);
    return () => window.removeEventListener("popstate", followHistory);
  }, []);

  const open = place !== null;
  // Kept while it closes, so what's on the sheet stays
  const [lastPlace, setLastPlace] = useState(place);
  if (place && place !== lastPlace) setLastPlace(place);
  const onOpenChange = (open: boolean) => {
    if (!open) closeSettings();
  };

  if (isMobile) {
    const isConsent = lastPlace === "consent";
    return (
      <ResponsiveDialog
        title={t(isConsent ? "privacy" : "title")}
        open={open}
        onOpenChange={onOpenChange}
      >
        {isConsent ? (
          <PrivacySettings />
        ) : (
          <SettingsPlaceContext value={lastPlace}>
            {account}
          </SettingsPlaceContext>
        )}
      </ResponsiveDialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* One height for every tab, so switching doesn't resize it */}
      <DialogContent className="h-[min(44rem,85dvh)] max-w-4xl">
        <Tabs
          value={place && tabOf[place]}
          onValueChange={(tab) => switchSettings(tab)}
          orientation="vertical"
          className="min-h-0 flex-1 gap-0"
        >
          {/* A panel of its own in the window, as on the iPad. Its corners run in parallel with the window's */}
          <div className="m-2 mr-0 flex w-60 shrink-0 flex-col rounded-[calc(var(--radius-window)-0.5rem)] bg-popover">
            <WindowBar
              className="px-2 pt-2"
              button={
                <DialogClose
                  aria-label={tDialog("close")}
                  render={<Button variant="secondary" size="icon" />}
                >
                  <Icon icon={Cancel01Icon} />
                </DialogClose>
              }
              title={
                <DialogTitle className={windowTitleClassName}>
                  {t("title")}
                </DialogTitle>
              }
            />
            <TabsList variant="sidebar" className="px-2">
              {settingsTabs.map((value) => (
                <TabsTrigger key={value} value={value}>
                  <IconTile {...settingsTiles[value]} />
                  {t(value)}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {settingsTabs.map((value) => (
            <TabsContent
              key={value}
              value={value}
              className="overflow-y-auto overscroll-contain px-5 pt-5 pb-8"
            >
              {panels[value]}
            </TabsContent>
          ))}
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
