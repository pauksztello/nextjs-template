"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, use } from "react";
import { IconTile } from "@/components/list-group";
import {
  type SettingsPlace,
  SettingsPlaceContext,
  switchSettings,
} from "@/components/settings/settings-place";
import { settingsTiles } from "@/components/settings/settings-tiles";
import {
  AppearanceScreen,
  LanguageScreen,
  PrivacyScreen,
} from "@/components/settings/site-settings";
import { DialogClose, DialogTitle } from "@/components/ui/dialog";
import {
  Tabs,
  TabsContent,
  TabsGroup,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { CloseButton, WindowBar } from "@/components/window";

type SettingsTab = {
  place: SettingsPlace;
  label: ReactNode;
  panel: ReactNode;
};

/** The icon and title of a tab */
export function TabLabel({ tile }: { tile: keyof typeof settingsTiles }) {
  const t = useTranslations("SettingsDialog");

  return (
    <>
      <IconTile {...settingsTiles[tile]} />
      {t(tile)}
    </>
  );
}

/** The site's own, for visitors too */
const siteTabs: SettingsTab[] = [
  {
    place: "appearance",
    label: <TabLabel tile="appearance" />,
    panel: (
      <>
        <AppearanceScreen />
        <LanguageScreen />
      </>
    ),
  },
  {
    place: "privacy",
    label: <TabLabel tile="privacy" />,
    panel: <PrivacyScreen />,
  },
];

/** The tab of each place without one of its own */
const tabOf: Partial<Record<SettingsPlace, SettingsPlace>> = {
  language: "appearance",
  consent: "privacy",
};

/**
 * Settings on larger screens: a sidebar with the account at the top and the site's own tabs under it. Signed out,
 * `signIn` takes the account's place. It isn't a tab, so there's no empty panel behind it. A place without a tab opens
 * the first one: `all`, and the account's when signed out
 */
export function SettingsWindow({
  signIn,
  accountTabs = [],
}: {
  signIn?: ReactNode;
  accountTabs?: SettingsTab[];
}) {
  const t = useTranslations("SettingsDialog");
  const place = use(SettingsPlaceContext);
  const tabs = [...accountTabs, ...siteTabs];
  const tabPlace = place && (tabOf[place] ?? place);
  const current = tabs.find((tab) => tab.place === tabPlace) ?? tabs[0];

  const renderTab = ({ place, label }: SettingsTab) => (
    <TabsTrigger key={place} value={place}>
      {label}
    </TabsTrigger>
  );

  return (
    <Tabs
      value={current.place}
      onValueChange={(place) => switchSettings(place)}
      className="min-h-0 flex-1"
    >
      {/* A panel of its own in the window, as on the iPad. Its corners run in parallel with the window's */}
      <div className="m-2 mr-0 flex w-60 shrink-0 flex-col rounded-[calc(var(--radius-window)-0.5rem)] bg-popover">
        <WindowBar
          className="px-2 pt-2"
          button={<DialogClose render={<CloseButton variant="secondary" />} />}
          title={<DialogTitle>{t("title")}</DialogTitle>}
        />
        <div className="flex flex-col gap-3 px-2">
          {signIn}
          <TabsList>
            {accountTabs.length > 0 && (
              <TabsGroup>{accountTabs.map(renderTab)}</TabsGroup>
            )}
            <TabsGroup>{siteTabs.map(renderTab)}</TabsGroup>
          </TabsList>
        </div>
      </div>
      {tabs.map(({ place, panel }) => (
        <TabsContent
          key={place}
          value={place}
          className="flex flex-col gap-12 overflow-y-auto overscroll-contain px-5 pt-5 pb-8"
        >
          {panel}
        </TabsContent>
      ))}
    </Tabs>
  );
}
