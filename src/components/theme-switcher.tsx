"use client";

import { useTheme } from "@wrksz/themes/client";
import { useTranslations } from "next-intl";
import { flushSync } from "react-dom";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";

const options = ["system", "light", "dark"] as const;

// Shows the saved theme before the first paint, as the page is built without it.
// "theme" is the default storage key of ThemeProvider
const showSavedTheme = `try {
  const theme = localStorage.getItem("theme");
  if (${JSON.stringify(options)}.includes(theme)) {
    document.currentScript.previousElementSibling.querySelector("select").value = theme;
  }
} catch {}`;

export function ThemeSwitcher() {
  const t = useTranslations("ThemeSwitcher");
  const { theme, setTheme } = useTheme();

  return (
    <>
      <NativeSelect
        aria-label={t("label")}
        // Choosing works only once React has loaded
        disabled={!theme}
        value={theme ?? "system"}
        onChange={(event) => {
          // Read now: React puts the old value back before the browser runs `update`
          const next = event.target.value as (typeof options)[number];
          const update = () => setTheme(next);
          // Instant where the browser can't animate it or the visitor asked for less motion
          if (
            !document.startViewTransition ||
            matchMedia("(prefers-reduced-motion: reduce)").matches
          )
            return update();
          // The browser snapshots the old theme, then the CSS in globals.css reveals the new one.
          // The theme has to be on the page by the end of the callback, hence flushSync
          document.startViewTransition({
            update: () => flushSync(update),
            types: ["theme"],
          });
        }}
        // Not dimmed while it waits, as it shows the right theme already
        className="has-[select:disabled]:opacity-100"
      >
        {options.map((option) => (
          <NativeSelectOption key={option} value={option}>
            {t(option)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <script
        // Runs only from the server's HTML; React warns about scripts it renders itself
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: showSavedTheme }}
      />
    </>
  );
}
