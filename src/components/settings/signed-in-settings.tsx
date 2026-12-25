"use client";

import type { ReactNode } from "react";
import type { Account } from "@/components/auth/account-avatar";
import { AccountSummary } from "@/components/auth/account-summary";
import { ListGroup } from "@/components/list-group";
import {
  displayName,
  ProfileSettings,
} from "@/components/settings/profile-settings";
import {
  SettingsWindow,
  TabLabel,
} from "@/components/settings/settings-window";
import { SignInMethodsSettings } from "@/components/settings/sign-in-methods-settings";
import { SignOutRow } from "@/components/settings/sign-out-rows";
import { SiteSettings } from "@/components/settings/site-settings";
import { useIsMobile } from "@/hooks/use-mobile";

/** All settings when signed in. Each of the account's places is a tab on larger screens, and on mobile a row, with signing out last */
export function SignedInSettings({
  account,
  lastName,
  handle,
  google,
  sessions,
}: {
  /** `name` is the first name */
  account: Account;
  lastName: string;
  /** Better Auth's `username`, shown after an @ */
  handle: string;
  /** Whether Google is connected, or `undefined` where there's no Google sign-in */
  google?: boolean;
  /** SessionsSettings, which renders on the server */
  sessions: ReactNode;
}) {
  const profile = (
    <ProfileSettings
      account={account}
      lastName={lastName}
      handle={handle}
      google={google ?? false}
    />
  );
  const signInMethods = (
    <SignInMethodsSettings email={account.email} google={google} />
  );

  if (useIsMobile()) {
    return (
      <>
        <ListGroup>{profile}</ListGroup>
        <ListGroup>
          {signInMethods}
          {sessions}
        </ListGroup>
        <SiteSettings />
        <ListGroup>
          <SignOutRow />
        </ListGroup>
      </>
    );
  }

  return (
    <SettingsWindow
      accountTabs={[
        {
          place: "profile",
          label: (
            <AccountSummary
              account={account}
              title={displayName(account, lastName)}
              detail={`@${handle}`}
            />
          ),
          panel: profile,
        },
        {
          place: "sign-in-methods",
          label: <TabLabel tile="signInMethods" />,
          panel: signInMethods,
        },
        {
          place: "devices",
          label: <TabLabel tile="devices" />,
          panel: sessions,
        },
      ]}
    />
  );
}
