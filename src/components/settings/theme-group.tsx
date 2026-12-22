"use client";

import { cn } from "cn";
import { useTranslations } from "next-intl";
import { ListGroup } from "@/components/list-group";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { type Theme, useSwitchTheme } from "@/hooks/use-switch-theme";

const themes = ["system", "light", "dark"] as const satisfies Theme[];

/** A preview per theme in one group, with a check under the chosen one. Each applies as soon as it's picked */
export function ThemeGroup() {
  const t = useTranslations("ThemeSwitcher");
  const { theme, switchTheme } = useSwitchTheme();

  return (
    <ListGroup footer={t("description")}>
      <RadioGroup<Theme | null>
        aria-label={t("label")}
        // null: none picked yet. undefined would leave the value to Base UI
        value={theme ?? null}
        onValueChange={(next) => next && switchTheme(next)}
        className="grid-cols-3 gap-4 px-(--inset) py-5"
      >
        {themes.map((option) => (
          // biome-ignore lint/a11y/noLabelWithoutControl: RadioGroupItem is the control
          <label
            key={option}
            className="flex cursor-pointer flex-col items-center gap-2 text-center text-sm"
          >
            <ThemePreview theme={option} />
            {t(option)}
            <RadioGroupItem value={option} />
          </label>
        ))}
      </RadioGroup>
    </ListGroup>
  );
}

/** A small drawing of the site in a theme's own colors, on a phone or on a larger screen. System is half light, half dark */
function ThemePreview({ theme }: { theme: Theme }) {
  return (
    <div
      aria-hidden
      className="relative h-26 w-15 overflow-hidden rounded-md border md:aspect-video md:h-auto md:w-full md:max-w-40"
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
