"use client";

import {
  PaintBoardIcon,
  SecurityLockIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { createSerializer, parseAsStringLiteral, useQueryState } from "nuqs";
import { Icon } from "@/components/icon";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useIsMobile } from "@/hooks/use-mobile";

/** Tabs `?settings=` can open. Any other value leaves the dialog closed */
const settingsTabs = ["account", "appearance", "privacy"] as const;
type SettingsTab = (typeof settingsTabs)[number];

const settingsTab = parseAsStringLiteral(settingsTabs);
const serialize = createSerializer({ settings: settingsTab });

const icons = {
  account: UserIcon,
  appearance: PaintBoardIcon,
  privacy: SecurityLockIcon,
};

/** The current URL with a settings tab open */
const urlWith = (tab: SettingsTab) =>
  serialize(window.location.href, { settings: tab });

/** Opens settings on a tab, from an event handler, with a history entry of its own so Back closes it. Not a hook like nuqs' setter, so callers need no `<Suspense>` */
export function openSettings(tab: SettingsTab) {
  // Next.js: useSearchParams follows the History API, without a server request.
  // The state marks the entry as ours, so closing can go back instead of leaving it behind
  window.history.pushState({ openedSettings: true }, "", urlWith(tab));
}

/**
 * Opens while the URL has `?settings=<tab>`, as a drawer on mobile. Reads the URL, so render it inside `<Suspense>`.
 * `account` is the Account tab's content, rendered on the server since it needs the signed-in user
 */
export function SettingsDialog({ account }: { account: React.ReactNode }) {
  const t = useTranslations("SettingsDialog");
  const [tab, setTab] = useQueryState("settings", settingsTab);
  const isMobile = useIsMobile();
  const panels: Record<SettingsTab, React.ReactNode> = {
    account,
    appearance: <AppearanceSettings />,
    privacy: <PrivacySettings />,
  };

  const open = tab !== null;
  const onOpenChange = (open: boolean) => {
    if (open) return;
    // Opened from a link, going back could leave the site
    if (window.history.state?.openedSettings) window.history.back();
    else setTab(null);
  };
  const onTabChange = (tab: SettingsTab) => {
    // Not setTab: nuqs clears the entry's state
    const { openedSettings } = window.history.state ?? {};
    window.history.replaceState({ openedSettings }, "", urlWith(tab));
  };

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
        drawer: "h-[80dvh] max-h-none",
      }}
    >
      <Tabs
        value={tab}
        onValueChange={onTabChange}
        orientation={isMobile ? "horizontal" : "vertical"}
        className="min-h-0 flex-1 px-2 pt-2 md:gap-0 md:p-0"
      >
        <TabsList
          variant="sidebar"
          // With the tabs' own pl-2, their icons line up with the px-4 content below
          className="pl-2 md:w-64 md:border-r md:bg-black/5 md:dark:bg-black/10 md:p-4"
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
            className="overflow-y-auto overscroll-contain px-4 pb-6 md:p-4"
          >
            {panels[value]}
          </TabsContent>
        ))}
      </Tabs>
    </ResponsiveDialog>
  );
}
