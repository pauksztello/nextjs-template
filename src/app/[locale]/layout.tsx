import { ThemeProvider } from "@wrksz/themes/next";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Consent } from "@/components/consent";
import { routing } from "@/i18n/routing";
import { getConsent } from "@/server/consent";
import "@/app/globals.css";
import { cn } from "cn";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin", "latin-ext"],
  preload: false,
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");

  return { title: t("title"), description: t("description") };
}

export default async function RootLayout({
  children,
}: LayoutProps<"/[locale]">) {
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      suppressHydrationWarning // The theme script sets the class before React loads
      className={cn(geistSans.variable, geistMono.variable, "antialiased")}
    >
      <body>
        <ThemeProvider disableTransitionOnChange>
          <NextIntlClientProvider>
            <Consent state={getConsent(locale)}>
              <NuqsAdapter>{children}</NuqsAdapter>
            </Consent>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
