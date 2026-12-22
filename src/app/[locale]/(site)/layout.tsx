import { Suspense } from "react";
import { AccountAvatar } from "@/components/auth/account-avatar";
import {
  AccountMenuBoundary,
  AccountSettingsBoundary,
} from "@/components/auth/account-boundaries";
import { AccountMenu } from "@/components/auth/account-menu";
import { LanguageSwitcher } from "@/components/language-switcher";
import { AccountSettings } from "@/components/settings/account-settings";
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
          <AccountMenuBoundary>
            <Suspense fallback={<AccountAvatar />}>
              <AccountMenu />
            </Suspense>
          </AccountMenuBoundary>
        </div>
      </SiteHeader>
      {children}
      <Suspense>
        <SettingsDialog
          account={
            <AccountSettingsBoundary>
              <AccountSettings />
            </AccountSettingsBoundary>
          }
        />
      </Suspense>
    </>
  );
}
