import type { Locale } from "next-intl";
import { useEffect, useState } from "react";

/**
 * Saves the choice to the account. Does nothing for visitors who aren't signed in.
 * A beacon finishes after the page is left, and keeps the auth client out of every page
 */
const saveLocale = (locale: Locale) =>
  navigator.sendBeacon(
    "/api/auth/update-user",
    new Blob([JSON.stringify({ locale })], { type: "application/json" }),
  );

/**
 * The language whose page is loading, or null, and a function to call as a switch starts.
 * It saves the choice, and shows the loader unless the page opens in another tab
 */
export function useSwitchingLanguage() {
  const [switchingTo, setSwitchingTo] = useState<Locale | null>(null);

  // Going back restores this page from the browser's cache, loader included
  useEffect(() => {
    const reset = () => setSwitchingTo(null);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  const startSwitching = (locale: Locale, { inThisTab = true } = {}) => {
    saveLocale(locale);
    if (inThisTab) setSwitchingTo(locale);
  };

  return [switchingTo, startSwitching] as const;
}
