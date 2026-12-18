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

const theme = defineTheme({
  // In place of c15t's blue. Our variables change with the theme, and c15t uses `colors` in dark mode too
  colors: {
    primary: "var(--primary)",
    primaryHover: "color-mix(in oklab, var(--primary) 80%, transparent)",
    textOnPrimary: "var(--primary-foreground)",
  },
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
        legalLinks: { privacyPolicy: { href: `/${language}/legal/privacy` } },
      }}
    >
      {children}
      <ConsentTheme theme={theme} />
      <ConsentBanner
        legalLinks={["privacyPolicy"]}
        description={t("description")}
        // Shorter than c15t's own labels, which don't fit in Polish
        acceptButtonText={t("accept")}
        rejectButtonText={t("reject")}
      />
      {/* In place of c15t's own preferences dialog */}
      <ConsentDialogToSettings />
    </ConsentRoot>
  );
}
