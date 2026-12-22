import { Suspense } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { PrivacySettingsDialog } from "@/components/settings/privacy-settings-dialog";
import { SiteHeader } from "@/components/site-header";

/** Signing in, with nothing else to do: no account menu or settings, only the cookie banner's privacy settings */
export default function AuthLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <>
      <SiteHeader>
        <LanguageSwitcher />
      </SiteHeader>
      {children}
      <Suspense>
        <PrivacySettingsDialog />
      </Suspense>
    </>
  );
}
