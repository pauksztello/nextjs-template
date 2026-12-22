"use client";

import { cn } from "cn";
import { type Locale, useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import {
  SettingsButtonRow,
  SettingsGroup,
} from "@/components/settings/settings-group";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { type Theme, useSwitchTheme } from "@/hooks/use-switch-theme";
import { useSwitchingLanguage } from "@/hooks/use-switching-language";
import { languages } from "@/i18n/languages";
import { getPathname, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

const themes = ["system", "light", "dark"] as const satisfies Theme[];

/** The Appearance tab: the language, and a card per theme. Each applies as soon as it's picked. On mobile, LanguageList and ThemeGroup instead */
export function AppearanceSettings() {
  const t = useTranslations("AppearanceSettings");
  const tTheme = useTranslations("ThemeSwitcher");
  const { theme, switchTheme } = useSwitchTheme();
  const themeLabelId = useId();

  return (
    <FieldSet variant="settings">
      <FieldLegend>{t("title")}</FieldLegend>
      <FieldDescription>{t("intro")}</FieldDescription>
      <LanguageField />
      <FieldSeparator />
      <Field>
        <FieldTitle id={themeLabelId}>{tTheme("label")}</FieldTitle>
        <FieldDescription>{t("themeDescription")}</FieldDescription>
        <RadioGroup<Theme | null>
          aria-labelledby={themeLabelId}
          // null: none picked yet. undefined would leave the value to Base UI
          value={theme ?? null}
          onValueChange={(next) => next && switchTheme(next)}
          className="max-w-2xl grid-cols-3 gap-3"
        >
          {themes.map((option) => (
            <FieldLabel key={option} className="cursor-pointer">
              <Field>
                <ThemePreview theme={option} />
                <div className="flex items-center gap-2">
                  <RadioGroupItem value={option} />
                  {tTheme(option)}
                </div>
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
      </Field>
    </FieldSet>
  );
}

/** The page's language, and a way to switch to another */
function useLanguageChoice() {
  const locale = useLocale();
  const pathname = usePathname();
  const [switchingTo, startSwitching] = useSwitchingLanguage();

  const switchLanguage = (next: Locale) => {
    startSwitching(next);
    // A full page load, as in the header's LanguageSwitcher. The query keeps this tab open.
    // TODO: switch with next-intl's router once the header's LanguageSwitcher can (see its TODO)
    window.location.assign(
      getPathname({ href: pathname, locale: next }) + window.location.search,
    );
  };

  return { locale, switchingTo, switchLanguage };
}

/** On mobile, the languages, the page's own checked */
export function LanguageList() {
  const t = useTranslations("AppearanceSettings");
  const { locale, switchingTo, switchLanguage } = useLanguageChoice();

  return (
    <SettingsGroup footer={t("languageDescription")}>
      {routing.locales.map((option) => (
        <SettingsButtonRow
          key={option}
          lang={option}
          label={languages[option]}
          aria-current={option === locale}
          checked={option === locale && !switchingTo}
          pending={option === switchingTo}
          // The page is already in it
          disabled={option === locale || switchingTo !== null}
          onClick={() => switchLanguage(option)}
        />
      ))}
    </SettingsGroup>
  );
}

/** On mobile, a preview per theme in one group, with a check under the chosen one. Each applies as soon as it's picked */
export function ThemeGroup() {
  const t = useTranslations("AppearanceSettings");
  const tTheme = useTranslations("ThemeSwitcher");
  const { theme, switchTheme } = useSwitchTheme();

  return (
    <SettingsGroup footer={t("themeDescription")}>
      <RadioGroup<Theme | null>
        aria-label={tTheme("label")}
        // null: none picked yet. undefined would leave the value to Base UI
        value={theme ?? null}
        onValueChange={(next) => next && switchTheme(next)}
        className="grid-cols-3 px-4 py-5"
      >
        {themes.map((option) => (
          // biome-ignore lint/a11y/noLabelWithoutControl: RadioGroupItem is the control
          <label
            key={option}
            className="flex cursor-pointer flex-col items-center gap-2 text-[0.9375rem]"
          >
            <ThemePreview theme={option} className="aspect-auto h-26 w-15" />
            {tTheme(option)}
            <RadioGroupItem value={option} variant="check" />
          </label>
        ))}
      </RadioGroup>
    </SettingsGroup>
  );
}

function LanguageField() {
  const t = useTranslations("AppearanceSettings");
  const selectId = useId();
  const { locale, switchingTo, switchLanguage } = useLanguageChoice();
  const switching = switchingTo !== null;

  return (
    <Field variant="settings">
      <FieldContent>
        <FieldLabel htmlFor={selectId}>{t("language")}</FieldLabel>
        <FieldDescription>{t("languageDescription")}</FieldDescription>
      </FieldContent>
      <Select<Locale>
        value={switchingTo ?? locale}
        onValueChange={(next) => next && switchLanguage(next)}
        disabled={switching}
        items={languages}
      >
        <SelectTrigger id={selectId}>
          <SelectValue />
          {switching && <Spinner />}
        </SelectTrigger>
        {/* Below the trigger, not over it with the chosen language lined up */}
        <SelectContent alignItemWithTrigger={false}>
          {routing.locales.map((option) => (
            <SelectItem
              key={option}
              value={option}
              lang={option}
              // The page is already in it
              disabled={option === locale}
            >
              {languages[option]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** A small drawing of the site in a theme's own colors. System is half light, half dark */
function ThemePreview({
  theme,
  className,
}: {
  theme: Theme;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "relative aspect-video overflow-hidden rounded-md border",
        className,
      )}
    >
      {theme !== "dark" && <PreviewPage className="light" />}
      {theme !== "light" && (
        <PreviewPage
          className={cn(
            "dark",
            theme === "system" && "[clip-path:inset(0_0_0_50%)]",
          )}
        />
      )}
    </div>
  );
}

/** `light` or `dark` in className picks the colors, whatever theme the site is in */
function PreviewPage({ className }: { className: string }) {
  return (
    <div
      className={cn("absolute inset-0 flex flex-col bg-background", className)}
    >
      <div className="flex h-1/5 items-center justify-between border-b px-[8%]">
        <div className="h-1 w-1/4 rounded-full bg-foreground" />
        <div className="size-1.5 rounded-full bg-muted-foreground" />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-[8%] px-[8%]">
        <div className="h-1.5 w-3/5 rounded-full bg-foreground" />
        <div className="h-1 w-full rounded-full bg-muted-foreground/50" />
        <div className="h-1 w-4/5 rounded-full bg-muted-foreground/50" />
        <div className="h-2.5 w-1/3 rounded-full bg-primary" />
      </div>
    </div>
  );
}
