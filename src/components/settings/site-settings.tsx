"use client";

import {
  LanguageCircleIcon,
  PaintBoardIcon,
  SecurityLockIcon,
} from "@hugeicons/core-free-icons";
import { useLocale, useTranslations } from "next-intl";
import { MobileSheet } from "@/components/mobile-sheet";
import {
  LanguageList,
  ThemeGroup,
} from "@/components/settings/appearance-settings";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import {
  SettingsButtonRow,
  SettingsGroup,
} from "@/components/settings/settings-group";
import { useSettingsScreen } from "@/components/settings/settings-place";
import { languages } from "@/i18n/languages";

/** On mobile, the rows for what isn't the account's: appearance, language and privacy. For visitors too */
export function SiteSettings() {
  const t = useTranslations("SettingsDialog");
  const tAppearance = useTranslations("AppearanceSettings");
  const locale = useLocale();
  const appearance = useSettingsScreen("appearance");
  const language = useSettingsScreen("language");
  const privacy = useSettingsScreen("privacy");

  return (
    <SettingsGroup>
      <MobileSheet
        title={t("appearance")}
        {...appearance}
        trigger={
          <SettingsButtonRow
            icon={PaintBoardIcon}
            tile="bg-indigo-500"
            label={t("appearance")}
            chevron
          />
        }
      >
        <ThemeGroup />
      </MobileSheet>
      <MobileSheet
        title={tAppearance("language")}
        {...language}
        trigger={
          <SettingsButtonRow
            icon={LanguageCircleIcon}
            tile="bg-sky-600"
            label={tAppearance("language")}
            value={languages[locale]}
            chevron
          />
        }
      >
        <LanguageList />
      </MobileSheet>
      <MobileSheet
        title={t("privacy")}
        {...privacy}
        trigger={
          <SettingsButtonRow
            icon={SecurityLockIcon}
            tile="bg-blue-600"
            label={t("privacy")}
            chevron
          />
        }
      >
        <PrivacySettings />
      </MobileSheet>
    </SettingsGroup>
  );
}
