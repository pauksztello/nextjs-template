import type { Locale } from "next-intl";

/**
 * Saves the language to the account. Does nothing for visitors who aren't signed in.
 * A beacon finishes even if the page is left, and keeps the auth client out of every page
 */
export const saveLocale = (locale: Locale) =>
  navigator.sendBeacon(
    "/api/auth/update-user",
    new Blob([JSON.stringify({ locale })], { type: "application/json" }),
  );
