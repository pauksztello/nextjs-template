"use client";

import { useTheme } from "@wrksz/themes/client";
import { useTranslations } from "next-intl";

const options = ["system", "light", "dark"] as const;

// Shows the saved theme before the first paint, as the page is built without it.
// "theme" is the default storage key of ThemeProvider
const showSavedTheme = `try {
  const theme = localStorage.getItem("theme");
  if (${JSON.stringify(options)}.includes(theme)) {
    document.currentScript.previousElementSibling.value = theme;
  }
} catch {}`;

export function ThemeSwitcher() {
  const t = useTranslations("ThemeSwitcher");
  const { theme, setTheme } = useTheme();

  return (
    <>
      <select
        aria-label={t("label")}
        // Choosing works only once React has loaded
        disabled={!theme}
        value={theme ?? "system"}
        onChange={(event) =>
          setTheme(event.target.value as (typeof options)[number])
        }
        className="rounded bg-background text-foreground"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {t(option)}
          </option>
        ))}
      </select>
      <script
        // Runs only from the server's HTML; React warns about scripts it renders itself
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: showSavedTheme }}
      />
    </>
  );
}
