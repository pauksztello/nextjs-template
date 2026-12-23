import { useLocale } from "next-intl";
import type { PropsWithChildren } from "react";
import { ConsentBanner } from "@/components/consent/consent-banner";
import { ConsentProvider } from "@/components/consent/consent-provider";
import { getConsent } from "@/server/consent";

/** Pages stay static: the server streams the visitor's consent and the banner after them */
export function Consent({ children }: PropsWithChildren) {
  const language = useLocale();

  return (
    <ConsentProvider language={language} state={getConsent(language)}>
      {children}
      <ConsentBanner />
    </ConsentProvider>
  );
}
