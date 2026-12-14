"use client";

import { gtag } from "@c15t/integrations/google-tag";
import {
  ConsentBanner,
  ConsentDialog,
  ConsentDialogLink,
  ConsentRoot,
  type ConsentRootProps,
  defineConsentConfig,
} from "c15t/next";
import { useLocale, useTranslations } from "next-intl";

const config = defineConsentConfig({
  backendURL: "/api/c15t",
  scripts: [
    gtag({
      id: process.env.NEXT_PUBLIC_GA_ID,
      category: "measurement",
      // The default contacts Google before the visitor has chosen
      loadMode: "after-consent",
    }),
  ],
  clearOnRevocation: { measurement: { cookies: ["_ga", "_ga_*"] } },
});

/** Pages stay static: the server streams the visitor's consent and the banner after them */
export function Consent({
  state,
  children,
}: Pick<ConsentRootProps, "state" | "children">) {
  const t = useTranslations("Consent");
  const language = useLocale();

  return (
    <ConsentRoot
      config={config}
      state={state}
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
      <ConsentBanner />
      <ConsentDialog />
      <footer className="p-4 text-center text-sm">
        <ConsentDialogLink>{t("settings")}</ConsentDialogLink>
      </footer>
    </ConsentRoot>
  );
}
