import {
  ConsentBanner,
  ConsentRoot,
  ConsentTheme,
  defineTheme,
} from "c15t/next";
import { useLocale, useTranslations } from "next-intl";
import type { PropsWithChildren } from "react";
import { ConsentDialogToSettings } from "@/components/consent/consent-dialog-to-settings";
import { getConsent } from "@/server/consent";

// In place of c15t's blue. Our variables already change with the theme, so dark uses the same ones
const colors = {
  primary: "var(--primary)",
  primaryHover: "color-mix(in oklab, var(--primary) 80%, transparent)",
  textOnPrimary: "var(--primary-foreground)",
};

const theme = defineTheme({
  colors,
  dark: colors,
  // c15t's corners follow --radius, which is larger where squircles are supported
  radius: {
    sm: "calc(var(--radius) * 0.4)",
    md: "calc(var(--radius) * 0.8)",
    lg: "calc(var(--radius) * 1.2)",
  },
});

/** Pages stay static: the server streams the visitor's consent and the banner after them */
export function Consent({ children }: PropsWithChildren) {
  const t = useTranslations("Consent");
  const language = useLocale();

  return (
    <ConsentRoot
      state={getConsent(language)}
      options={{
        // Functionality has no script to register it, such as the hint for how the visitor last signed in
        consentCategories: ["necessary", "functionality", "measurement"],
        legalLinks: { privacyPolicy: { href: `/${language}/legal/privacy` } },
        i18n: {
          messages: {
            [language]: {
              // Shorter than c15t's own labels, which don't fit in Polish
              common: { acceptAll: t("accept"), rejectAll: t("reject") },
              cookieBanner: { description: t("description") },
            },
          },
        },
      }}
    >
      {children}
      <ConsentTheme theme={theme} />
      <ConsentBanner legalLinks={["privacyPolicy"]} />
      {/* In place of c15t's own preferences dialog */}
      <ConsentDialogToSettings />
    </ConsentRoot>
  );
}
