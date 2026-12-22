"use client";

import { ThemeProvider } from "@wrksz/themes";
import type { ErrorInfo } from "next/error";
import { useParams } from "next/navigation";
import { type Locale, type Messages, NextIntlClientProvider } from "next-intl";
import { ErrorPage } from "@/components/error-page";
import { localeOrDefault } from "@/i18n/routing";
import "@/app/globals.css";

/** The same as in `en.json` and `pl.json`. Every page loads this file, and importing those would add all their texts */
const messages: Record<Locale, Pick<Messages, "ErrorPage">> = {
  en: {
    ErrorPage: {
      title: "Something went wrong",
      description: "Try again. If it keeps happening, come back later.",
      retry: "Try again",
    },
  },
  pl: {
    ErrorPage: {
      title: "Coś poszło nie tak",
      description: "Spróbuj ponownie. Jeśli to się powtarza, wróć później.",
      retry: "Spróbuj ponownie",
    },
  },
};

/** A layout or the sign-in page failed. Replaces the whole document, so it brings its own language, theme and styles */
export default function GlobalError({ retry }: ErrorInfo) {
  const locale = localeOrDefault(useParams().locale);

  return (
    <html lang={locale} className="antialiased">
      <body>
        <title>{messages[locale].ErrorPage.title}</title>
        <ThemeProvider>
          <NextIntlClientProvider locale={locale} messages={messages[locale]}>
            <div className="flex min-h-svh flex-col">
              <ErrorPage retry={retry} />
            </div>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
