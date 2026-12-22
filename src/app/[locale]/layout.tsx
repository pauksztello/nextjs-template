import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { ThemeProvider } from "@wrksz/themes/next";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { AccountAvatar } from "@/components/auth/account-avatar";
import { AccountMenu } from "@/components/auth/account-menu";
import { Consent } from "@/components/consent/consent";
import { LanguageSwitcher } from "@/components/language-switcher";
import { AccountSettings } from "@/components/settings/account-settings";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { SiteHeader } from "@/components/site-header";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import "@/app/globals.css";
import { cn } from "cn";
import { Suspense } from "react";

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
  return (
    <html
      lang={await getLocale()}
      suppressHydrationWarning // The theme script sets the class before React loads
      className={cn(geistSans.variable, geistMono.variable, "antialiased")}
    >
      {/* Base UI: dialog backdrops are positioned against the body, for iOS 26+ Safari */}
      <body className="relative">
        <ThemeProvider disableTransitionOnChange>
          <NextIntlClientProvider>
            <Consent>
              <NuqsAdapter>
                <TooltipProvider>
                  {/* Base UI: popups render after this, so they always show above the page */}
                  <div className="isolate flex min-h-svh flex-col">
                    <SiteHeader>
                      <Link
                        href="/"
                        className="rounded-md font-semibold text-lg tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        Cathoclesia
                      </Link>
                      <div className="flex items-center gap-1">
                        <LanguageSwitcher />
                        <ThemeSwitcher />
                        <div className="flex md:ml-2">
                          <Suspense fallback={<AccountAvatar />}>
                            <AccountMenu />
                          </Suspense>
                        </div>
                      </div>
                    </SiteHeader>
                    {children}
                    <Suspense>
                      <SettingsDialog account={<AccountSettings />} />
                    </Suspense>
                  </div>
                  <Toaster />
                </TooltipProvider>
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
