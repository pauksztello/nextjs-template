"use client";

import {
  ComputerIcon,
  Moon02Icon,
  Sun01Icon,
} from "@hugeicons/core-free-icons";
import type { ResolvedTheme } from "@wrksz/themes/client";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { type Theme, useSwitchTheme } from "@/hooks/use-switch-theme";
import { recolorSafariBars } from "@/lib/safari-bars";

type Look = ResolvedTheme;

// All three render, and the button's data-theme shows one, so the page can pick it before React loads
const icons = [
  {
    theme: "system",
    icon: ComputerIcon,
    className: "group-data-[theme=system]/theme:block",
  },
  {
    theme: "light",
    icon: Sun01Icon,
    className: "group-data-[theme=light]/theme:block",
  },
  {
    theme: "dark",
    icon: Moon02Icon,
    className: "group-data-[theme=dark]/theme:block",
  },
];

// Marks the saved theme on the button before the first paint, as the page is built without it.
// "theme" is ThemeProvider's default storage key, and System its default theme
const showSavedTheme = `try {
  const theme = localStorage.getItem("theme");
  document.currentScript.previousElementSibling.dataset.theme =
    ["light", "dark"].includes(theme) ? theme : "system";
} catch {}`;

const opposite = (look: Look): Look => (look === "light" ? "dark" : "light");

/**
 * Each click shows the other look, and once both have been shown, comes back to System.
 * From Dark: Dark → Light → System. From Light: Light → Dark → System. From System, the look
 * the system isn't using comes first
 */
function nextTheme(
  theme: Theme,
  previous: Theme | undefined,
  system: Look,
): Theme {
  if (theme === "system") return opposite(system);
  return previous === opposite(theme) ? "system" : opposite(theme);
}

/** The header's button. Hidden on mobile, where the theme is in settings */
export function ThemeSwitcher() {
  const t = useTranslations("ThemeSwitcher");
  const { theme, systemTheme, switchTheme } = useSwitchTheme();
  const ready = theme !== undefined && systemTheme !== undefined;
  // The theme before the last click, which decides whether System comes next
  const previous = useRef<Theme>(undefined);

  // The device can change its look too, which System follows. Here as the header is on every page
  useEffect(() => {
    const systemLook = matchMedia("(prefers-color-scheme: dark)");
    systemLook.addEventListener("change", recolorSafariBars);
    return () => systemLook.removeEventListener("change", recolorSafariBars);
  }, []);

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        data-theme={theme}
        // The script below sets data-theme before React loads
        suppressHydrationWarning
        // Clicking works only once React has loaded. Not dimmed while it waits,
        // as it shows the right icon already
        disabled={!ready}
        className="group/theme disabled:opacity-100 max-md:hidden"
        aria-label={ready ? t("toggle", { theme: t(theme) }) : t("label")}
        onClick={() => {
          if (!ready) return;
          const next = nextTheme(theme, previous.current, systemTheme);
          previous.current = theme;
          switchTheme(next);
        }}
      >
        {icons.map(({ theme: option, icon, className }) => (
          <Icon key={option} icon={icon} className={cn("hidden", className)} />
        ))}
      </Button>
      <script
        // Runs only from the server's HTML; React warns about scripts it renders itself
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: showSavedTheme }}
      />
    </>
  );
}
