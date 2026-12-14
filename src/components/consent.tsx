import {
  ConsentBanner,
  ConsentDialog,
  ConsentDialogLink,
  ConsentRoot,
} from "c15t/next";
import { useLocale, useTranslations } from "next-intl";
import type { PropsWithChildren } from "react";
import { getConsent } from "@/server/consent";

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
      <ConsentBanner />
      <ConsentDialog />
      <footer className="p-4 text-center text-sm">
        <ConsentDialogLink>{t("settings")}</ConsentDialogLink>
      </footer>
    </ConsentRoot>
  );
}
