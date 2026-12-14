import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";

const origin = process.env.NEXT_PUBLIC_ORIGIN;

/** Paths without the language, e.g. `/about`. The home page is an empty string */
const paths = [""];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.flatMap((path) => {
    const languages = Object.fromEntries(
      routing.locales.map((locale) => [locale, `${origin}/${locale}${path}`]),
    );

    return Object.values(languages).map((url) => ({
      url,
      alternates: {
        // Redirects to the visitor's language
        languages: { ...languages, "x-default": `${origin}${path || "/"}` },
      },
    }));
  });
}
