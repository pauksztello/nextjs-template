"use client";

import type { Locale } from "next-intl";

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

export function LanguageSwitcher() {
  return (
    <nav className="flex gap-4">
      {/* Full page loads: each language has its own layout, so <Link> would start consent
          and analytics again, and the cookie banner could come back after it was answered */}
      {(Object.keys(languages) as Locale[]).map((locale) => (
        <a
          key={locale}
          href={`/${locale}`}
          hrefLang={locale}
          lang={locale}
          onClick={() => saveLocale(locale)}
        >
          {languages[locale]}
        </a>
      ))}
    </nav>
  );
}
