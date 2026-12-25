import { Suspense } from "react";
import { AccountAvatar } from "@/components/auth/account-avatar";
import { AccountMenu } from "@/components/auth/account-menu";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SettingsContent } from "@/components/settings/settings-content";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { SiteHeader } from "@/components/site-header";
import { ThemeSwitcher } from "@/components/theme-switcher";

/** Every page but sign-in: the full header, and settings */
export default function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  return (
    <>
      <SiteHeader>
        {/* On mobile they're in settings, which the avatar opens */}
        <div className="flex items-center gap-1 max-md:hidden">
          <LanguageSwitcher />
          <ThemeSwitcher />
        </div>
        <div className="flex md:ml-2">
          <Suspense fallback={<AccountAvatar />}>
            <AccountMenu />
          </Suspense>
        </div>
      </SiteHeader>
      {children}
      <Suspense>
        <SettingsDialog>
          <SettingsContent />
        </SettingsDialog>
      </Suspense>
    </>
  );
}
