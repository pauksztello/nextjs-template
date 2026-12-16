"use client";

import { LanguagesIcon, Loading03Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { type Locale, useLocale } from "next-intl";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";
import { getPathname, usePathname } from "@/i18n/navigation";

const languages: Record<Locale, string> = { en: "English", pl: "Polski" };

/**
 * Saves the choice to the account. Does nothing for visitors who aren't signed in.
 * A beacon finishes after the page is left, and keeps the auth client out of every page
 */
const saveLocale = (locale: Locale) =>
  navigator.sendBeacon(
    "/api/auth/update-user",
    new Blob([JSON.stringify({ locale })], { type: "application/json" }),
  );

/** Switches to the other language, staying on the same page */
export function LanguageSwitcher() {
  const target: Locale = useLocale() === "en" ? "pl" : "en";
  const pathname = usePathname();
  const [switching, setSwitching] = useState(false);

  // Going back restores this page from the browser's cache, loader included
  useEffect(() => {
    const reset = () => setSwitching(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  return (
    // A full page load: each language has its own layout, so <Link> would start consent
    // and analytics again, and the cookie banner could come back after it was answered
    <a
      href={getPathname({ href: pathname, locale: target })}
      hrefLang={target}
      lang={target}
      // Screen readers would spell the short code out letter by letter
      aria-label={languages[target]}
      aria-disabled={switching || undefined}
      onClick={(event) => {
        if (switching) {
          event.preventDefault();
          return;
        }
        saveLocale(target);
        // A modifier opens the page in a new tab or window, and this one stays as it is
        if (
          !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        ) {
          setSwitching(true);
        }
      }}
      className={cn(
        buttonVariants({ variant: "ghost" }),
        "aria-disabled:pointer-events-none aria-disabled:opacity-50",
      )}
    >
      <Icon
        icon={switching ? Loading03Icon : LanguagesIcon}
        data-icon="inline-start"
        className={cn(switching && "animate-spin")}
      />
      <span className="sm:hidden">{target}</span>
      <span className="hidden sm:inline">{languages[target]}</span>
    </a>
  );
}
