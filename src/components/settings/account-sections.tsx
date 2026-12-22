"use client";

import type { ReactNode } from "react";
import { SettingsGroup } from "@/components/settings/settings-group";
import { SignOutRow } from "@/components/settings/sign-out-row";
import { SiteSettings } from "@/components/settings/site-settings";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Lays out the account's sections: one under another in the Account tab. On mobile each is a row that opens its screen,
 * in the list of all settings, with the site's own after them and signing out last. Deleting the account is in the profile's
 */
export function AccountSections({
  profile,
  signInMethods,
  sessions,
  deleteAccount,
}: Record<
  "profile" | "signInMethods" | "sessions" | "deleteAccount",
  ReactNode
>) {
  if (useIsMobile()) {
    return (
      <div className="flex flex-col gap-7">
        <SettingsGroup>{profile}</SettingsGroup>
        <SettingsGroup>
          {signInMethods}
          {sessions}
        </SettingsGroup>
        <SiteSettings />
        <SettingsGroup>
          <SignOutRow />
        </SettingsGroup>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-12">
      {profile}
      {signInMethods}
      {sessions}
      {deleteAccount}
    </div>
  );
}
