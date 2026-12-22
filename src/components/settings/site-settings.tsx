"use client";

import { useLocale, useTranslations } from "next-intl";
import { ListButtonRow, ListGroup } from "@/components/list-group";
import {
  LanguageList,
  ThemeGroup,
} from "@/components/settings/appearance-settings";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import { SettingsScreen } from "@/components/settings/settings-screen";
import { settingsTiles } from "@/components/settings/settings-tiles";
import { languages } from "@/i18n/languages";

/** On mobile, the rows for what isn't the account's: appearance, language and privacy. For visitors too */
export function SiteSettings() {
  const t = useTranslations("SettingsDialog");
  const tAppearance = useTranslations("AppearanceSettings");
  const locale = useLocale();

  return (
    <ListGroup>
      <SettingsScreen
        title={t("appearance")}
        place="appearance"
        trigger={
          <ListButtonRow
            {...settingsTiles.appearance}
            label={t("appearance")}
            chevron
          />
        }
      >
        <ThemeGroup />
      </SettingsScreen>
      <SettingsScreen
        title={tAppearance("language")}
        place="language"
        trigger={
          <ListButtonRow
            {...settingsTiles.language}
            label={tAppearance("language")}
            value={languages[locale]}
            chevron
          />
        }
      >
        <LanguageList />
      </SettingsScreen>
      <SettingsScreen
        title={t("privacy")}
        place="privacy"
        trigger={
          <ListButtonRow
            {...settingsTiles.privacy}
            label={t("privacy")}
            chevron
          />
        }
      >
        <PrivacySettings />
      </SettingsScreen>
    </ListGroup>
  );
}
