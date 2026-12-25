import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { ThemeProvider } from "@wrksz/themes/next";
import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { type Locale, NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Consent } from "@/components/consent/consent";
import { RefreshProvider } from "@/components/refresh-provider";
import { Toaster } from "@/components/ui/toast";
import { routing } from "@/i18n/routing";
import { themeColors } from "@/lib/theme-colors";
import "@/app/globals.css";
import { cn } from "cn";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/** Open Graph wants a territory too */
const openGraphLocales: Record<Locale, string> = { en: "en_US", pl: "pl_PL" };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");

  return {
    metadataBase: process.env.NEXT_PUBLIC_ORIGIN,
    title: t("title"),
    description: t("description"),
    // No title here: link previews take each page's own `title`, and this one would replace it.
    // A page with its own `openGraph` replaces all of this, so it has to repeat it
    openGraph: { type: "website", locale: openGraphLocales[await getLocale()] },
  };
}

export default async function RootLayout({
  children,
}: LayoutProps<"/[locale]">) {
  return (
    <html
      lang={await getLocale()}
      suppressHydrationWarning // The theme script sets the class before React loads
      className={cn(geistSans.variable, "antialiased")}
    >
      {/* Base UI: dialog backdrops are positioned against the body, for iOS 26+ Safari */}
      <body className="relative">
        <ThemeProvider disableTransitionOnChange themeColor={themeColors}>
          <NextIntlClientProvider>
            <Consent>
              <NuqsAdapter>
                {/* Base UI: popups render after this, so they always show above the page */}
                <div className="isolate flex min-h-svh flex-col">
                  <RefreshProvider>{children}</RefreshProvider>
                </div>
                <Toaster />
              </NuqsAdapter>
            </Consent>
          </NextIntlClientProvider>
        </ThemeProvider>
        <Analytics />
        <SpeedInsights sampleRate={0.5} />
      </body>
    </html>
  );
}
