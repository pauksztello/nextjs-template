"use client";

import {
  ComputerIcon,
  Moon02Icon,
  Sun01Icon,
} from "@hugeicons/core-free-icons";
import { useTheme } from "@wrksz/themes/client";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { flushSync } from "react-dom";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";

type Theme = "system" | "light" | "dark";
type Look = "light" | "dark";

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

export function ThemeSwitcher() {
  const t = useTranslations("ThemeSwitcher");
  const { theme, systemTheme, resolvedTheme, setTheme } = useTheme();
  // Both are unknown until React loads in the browser
  const ready = theme !== undefined && systemTheme !== undefined;
  // The theme before the last click, which decides whether System comes next
  const previous = useRef<Theme>(undefined);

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
        className="group/theme disabled:opacity-100"
        aria-label={ready ? t("toggle", { theme: t(theme) }) : t("label")}
        onClick={() => {
          if (!ready) return;
          const next = nextTheme(theme, previous.current, systemTheme);
          previous.current = theme;
          const update = () => setTheme(next);
          const nextLook = next === "system" ? systemTheme : next;
          // Instant when the page keeps its look, where the browser can't animate it,
          // or the visitor asked for less motion. The reveal goes bottom up, so with
          // nothing else changing the icon would update last
          if (
            nextLook === resolvedTheme ||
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
