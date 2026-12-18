"use client";

import {
  PaintBoardIcon,
  SecurityLockIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { createSerializer, parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect } from "react";
import { Icon } from "@/components/icon";
import { ResponsiveDialog, useIsDrawer } from "@/components/responsive-dialog";
import { AppearanceSettings } from "@/components/settings/appearance-settings";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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

/**
 * Whether openSettings pushed the entry we're on, so closing can go back instead of leaving it behind.
 * Kept here, not in the entry's state, because Next rewrites that state after a Server Action refreshes the page.
 * False after a load, and again after Back or Forward, so a dialog opened from a link never goes back off the site
 */
let openedHere = false;

/** Opens settings on a tab, from an event handler, with a history entry of its own so Back closes it. Not a hook like nuqs' setter, so callers need no `<Suspense>` */
export function openSettings(tab: SettingsTab) {
  openedHere = true;
  // Next.js: useSearchParams follows the History API, without a server request
  window.history.pushState(null, "", urlWith(tab));
}

/**
 * Opens while the URL has `?settings=<tab>`, as a drawer on mobile. Reads the URL, so render it inside `<Suspense>`.
 * `account` is the Account tab's content, rendered on the server since it needs the signed-in user
 */
export function SettingsDialog({ account }: { account: React.ReactNode }) {
  const t = useTranslations("SettingsDialog");
  const [tab, setTab] = useQueryState("settings", settingsTab);

  useEffect(() => {
    const forget = () => {
      openedHere = false;
    };
    window.addEventListener("popstate", forget);
    return () => window.removeEventListener("popstate", forget);
  }, []);

  const open = tab !== null;
  const onOpenChange = (open: boolean) => {
    if (open) return;
    if (openedHere) {
      openedHere = false;
      window.history.back();
    } else setTab(null);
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
      }}
    >
      <SettingsTabs tab={tab} setTab={setTab} account={account} />
    </ResponsiveDialog>
  );
}

/**
 * The tabs and their panels, laid out for the look the dialog kept, a drawer's row or a dialog's sidebar, rather than
 * for the window's width: the dialog keeps its look until it closes (src/components/responsive-dialog.tsx)
 */
function SettingsTabs({
  tab,
  setTab,
  account,
}: {
  tab: SettingsTab | null;
  setTab: (tab: SettingsTab) => void;
  account: React.ReactNode;
}) {
  const t = useTranslations("SettingsDialog");
  const isDrawer = useIsDrawer();
  const panels: Record<SettingsTab, React.ReactNode> = {
    account,
    appearance: <AppearanceSettings />,
    privacy: <PrivacySettings />,
  };

  return (
    <Tabs
      value={tab}
      // Not onValueChange={setTab}: Base UI's second argument would reach nuqs as options
      onValueChange={(tab) => setTab(tab)}
      orientation={isDrawer ? "horizontal" : "vertical"}
      className={cn("min-h-0 flex-1", isDrawer ? "px-2 pt-2" : "gap-0")}
    >
      <TabsList
        variant="sidebar"
        // With the tabs' own pl-2, their icons line up with the px-4 content below
        className={cn(
          "pl-2",
          !isDrawer && "w-64 border-r bg-black/5 p-4 dark:bg-black/10",
        )}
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
          className={cn(
            "overflow-y-auto overscroll-contain",
            isDrawer ? "px-4 pb-6" : "p-4",
          )}
        >
          {panels[value]}
        </TabsContent>
      ))}
    </Tabs>
  );
}
