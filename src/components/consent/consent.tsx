import { ConsentRoot } from "c15t/next";
import { useLocale } from "next-intl";
import type { PropsWithChildren } from "react";
import { ConsentBanner } from "@/components/consent/consent-banner";
import { getConsent } from "@/server/consent";

/** Pages stay static: the server streams the visitor's consent and the banner after them */
export function Consent({ children }: PropsWithChildren) {
  const language = useLocale();

  return (
    <ConsentRoot
      state={getConsent(language)}
      options={{
        legalLinks: { privacyPolicy: { href: `/${language}/legal/privacy` } },
      }}
    >
      {children}
      <ConsentBanner />
    </ConsentRoot>
  );
}
