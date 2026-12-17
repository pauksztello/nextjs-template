import { hasLocale, type Locale } from "next-intl";
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "pl"],
  defaultLocale: "en",
  /** Every page has a prefix (`/en/about`, `/pl/about`). `/` redirects to the visitor's language and is the `x-default` */
  localePrefix: "always",
  // alternateLinks: false, TODO: enable this when we have pages with content in one language only
});

/** `value` when it's one of our languages, else the default one */
export function localeOrDefault(value: string | null | undefined): Locale {
  return hasLocale(routing.locales, value) ? value : routing.defaultLocale;
}
