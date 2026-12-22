"use client";

import {
  PaintBoardIcon,
  SecurityLockIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import {
  closeSettings,
  followHistory,
  type SettingsPlace,
  SettingsPlaceContext,
  switchSettings,
  useSettingsPlace,
} from "@/components/settings/settings-place";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
};

const icons = {
  account: UserIcon,
  appearance: PaintBoardIcon,
  privacy: SecurityLockIcon,
};

/**
 * Opens while the URL has `?settings=<place>`. On mobile it's a sheet with one list of all settings, which `account`
 * lays out, and a screen for each other place. On larger screens it's a dialog with tabs. Reads the URL, so render it
 * inside `<Suspense>`. `account` is the Account tab's content, rendered on the server since it needs the signed-in user
 */
export function SettingsDialog({ account }: { account: React.ReactNode }) {
  const t = useTranslations("SettingsDialog");
  const place = useSettingsPlace();
  const isMobile = useIsMobile();
  const panels: Record<SettingsTab, React.ReactNode> = {
    account,
    appearance: <AppearanceSettings />,
    privacy: <PrivacySettings />,
  };

  useEffect(() => {
    window.addEventListener("popstate", followHistory);
    return () => window.removeEventListener("popstate", followHistory);
  }, []);

  const open = place !== null;
  // Kept while it closes, for SettingsPlaceContext
  const [lastPlace, setLastPlace] = useState(place);
  if (place && place !== lastPlace) setLastPlace(place);
  const onOpenChange = (open: boolean) => {
    if (!open) closeSettings();
  };

  if (isMobile) {
    return (
      <ResponsiveDialog
        title={t("title")}
        open={open}
        onOpenChange={onOpenChange}
      >
        <SettingsPlaceContext value={lastPlace}>{account}</SettingsPlaceContext>
      </ResponsiveDialog>
    );
  }

  return (
    <ResponsiveDialog
      title={t("title")}
      open={open}
      onOpenChange={onOpenChange}
      classNames={{
        // One height for every tab, so switching doesn't resize it: the header, then the tabs, whose panels scroll
        dialog:
          "h-[min(48rem,85dvh)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-6xl",
        dialogHeader: "border-b p-4",
      }}
    >
      <Tabs
        value={place && tabOf[place]}
        onValueChange={(tab) => switchSettings(tab)}
        orientation="vertical"
        className="min-h-0 flex-1 gap-0"
      >
        <TabsList
          variant="sidebar"
          className="w-64 border-r bg-black/5 p-4 dark:bg-black/10"
        >
          {settingsTabs.map((value) => (
            <TabsTrigger key={value} value={value}>
              <Icon icon={icons[value]} />
              {t(value)}
            </TabsTrigger>
          ))}
        </TabsList>
        {settingsTabs.map((value) => (
          <TabsContent
            key={value}
            value={value}
            className="overflow-y-auto overscroll-contain p-4"
          >
            {panels[value]}
          </TabsContent>
        ))}
      </Tabs>
    </ResponsiveDialog>
  );
}
