"use client";

import { useLocale, useTranslations } from "next-intl";
import { ListGroup } from "@/components/list-group";
import { LanguageList } from "@/components/settings/language-list";
import { PrivacySettings } from "@/components/settings/privacy-settings";
import { SettingsScreen } from "@/components/settings/settings-screen";
import { settingsTiles } from "@/components/settings/settings-tiles";
import { ThemeGroup } from "@/components/settings/theme-group";
import { languages } from "@/i18n/languages";

export function AppearanceScreen() {
  const t = useTranslations("SettingsDialog");

  return (
    <SettingsScreen
      place="appearance"
      title={t("appearance")}
      {...settingsTiles.appearance}
    >
      <ThemeGroup />
    </SettingsScreen>
  );
}

export function LanguageScreen() {
  const t = useTranslations("SettingsDialog");

  return (
    <SettingsScreen
      place="language"
      title={t("language")}
      value={languages[useLocale()]}
      {...settingsTiles.language}
    >
      <LanguageList />
    </SettingsScreen>
  );
}

export function PrivacyScreen() {
  const t = useTranslations("SettingsDialog");

  return (
    <SettingsScreen
      place="privacy"
      title={t("privacy")}
      {...settingsTiles.privacy}
    >
      <PrivacySettings />
    </SettingsScreen>
  );
}

/** On mobile, the rows for what isn't the account's. For visitors too */
export function SiteSettings() {
  return (
    <ListGroup>
      <AppearanceScreen />
      <LanguageScreen />
      <PrivacyScreen />
    </ListGroup>
  );
}
