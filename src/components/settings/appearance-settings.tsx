"use client";

import { cn } from "cn";
import { type Locale, useLocale, useTranslations } from "next-intl";
import { ListButtonRow, ListGroup } from "@/components/list-group";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { type Theme, useSwitchTheme } from "@/hooks/use-switch-theme";
import { useSwitchingLanguage } from "@/hooks/use-switching-language";
import { languages } from "@/i18n/languages";
import { getPathname, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

const themes = ["system", "light", "dark"] as const satisfies Theme[];

/** The languages, the page's own checked. `header` is for where nothing above says it's the language */
export function LanguageList({ header }: { header?: string }) {
  const t = useTranslations("AppearanceSettings");
  const locale = useLocale();
  const pathname = usePathname();
  const [switchingTo, startSwitching] = useSwitchingLanguage();

  const switchLanguage = (next: Locale) => {
    startSwitching(next);
    // A full page load, as in the header's LanguageSwitcher. The query keeps settings open.
    // TODO: switch with next-intl's router once the header's LanguageSwitcher can (see its TODO)
    window.location.assign(
      getPathname({ href: pathname, locale: next }) + window.location.search,
    );
  };

  return (
    <ListGroup header={header} footer={t("languageDescription")}>
      {routing.locales.map((option) => (
        <ListButtonRow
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
    </ListGroup>
  );
}

/** A preview per theme in one group, with a check under the chosen one. Each applies as soon as it's picked */
export function ThemeGroup() {
  const t = useTranslations("AppearanceSettings");
  const tTheme = useTranslations("ThemeSwitcher");
  const { theme, switchTheme } = useSwitchTheme();

  return (
    <ListGroup footer={t("themeDescription")}>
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
            className="flex cursor-pointer flex-col items-center gap-2 text-sm"
          >
            <ThemePreview
              theme={option}
              className="h-26 w-15 md:aspect-video md:h-auto md:w-40"
            />
            {tTheme(option)}
            <RadioGroupItem value={option} />
          </label>
        ))}
      </RadioGroup>
    </ListGroup>
  );
}

/** A small drawing of the site in a theme's own colors. System is half light, half dark */
function ThemePreview({
  theme,
  className,
}: {
  theme: Theme;
  /** Its size */
  className: string;
}) {
  return (
    <div
      aria-hidden
      className={cn("relative overflow-hidden rounded-md border", className)}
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
