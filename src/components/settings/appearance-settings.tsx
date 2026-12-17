"use client";

import { Loading03Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { type Locale, useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { Icon } from "@/components/icon";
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
import { type Theme, useSwitchTheme } from "@/hooks/use-switch-theme";
import { useSwitchingLanguage } from "@/hooks/use-switching-language";
import { languages } from "@/i18n/languages";
import { getPathname, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

const themes = ["system", "light", "dark"] as const satisfies Theme[];

/** The Appearance tab: the language, and a card per theme. Each applies as soon as it's picked */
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
          className="max-w-2xl grid-cols-3 md:gap-3"
        >
          {themes.map((option) => (
            <FieldLabel key={option} className="cursor-pointer">
              <Field>
                <ThemePreview theme={option} />
                {/* On mobile, the longest names don't fit beside the radio */}
                <div className="flex flex-col items-center gap-2 md:flex-row">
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

function LanguageField() {
  const t = useTranslations("AppearanceSettings");
  const locale = useLocale();
  const pathname = usePathname();
  const selectId = useId();
  const [switchingTo, startSwitching] = useSwitchingLanguage();
  const switching = switchingTo !== null;

  const switchLanguage = (next: Locale) => {
    startSwitching(next);
    // A full page load, as in the header's LanguageSwitcher. The query keeps this tab open.
    // TODO: switch with next-intl's router once the header's LanguageSwitcher can (see its TODO)
    window.location.assign(
      getPathname({ href: pathname, locale: next }) + window.location.search,
    );
  };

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
        <SelectTrigger id={selectId} className="md:w-48">
          <SelectValue />
          {switching && <Icon icon={Loading03Icon} className="animate-spin" />}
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
function ThemePreview({ theme }: { theme: Theme }) {
  return (
    <div
      aria-hidden
      className="relative aspect-4/3 overflow-hidden rounded-md border md:aspect-video"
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
