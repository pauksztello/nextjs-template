import {
  ConsentBanner,
  ConsentDialog,
  ConsentDialogLink,
  ConsentRoot,
  ConsentTheme,
  defineTheme,
} from "c15t/next";
import { useLocale, useTranslations } from "next-intl";
import type { PropsWithChildren } from "react";
import { getConsent } from "@/server/consent";

// c15t's corners follow --radius, which is larger where squircles are supported
const theme = defineTheme({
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
      <ConsentBanner />
      <ConsentDialog />
      <footer className="p-4 text-center text-sm">
        <ConsentDialogLink>{t("settings")}</ConsentDialogLink>
      </footer>
    </ConsentRoot>
  );
}
