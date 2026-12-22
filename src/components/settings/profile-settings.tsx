"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { ListButtonRow, ListGroup } from "@/components/list-group";
import { AvatarField } from "@/components/settings/avatar-field";
import { DeleteAccountSettings } from "@/components/settings/delete-account-settings";
import { EmailField } from "@/components/settings/email-field";
import { HandleField } from "@/components/settings/handle-field";
import { NameField } from "@/components/settings/name-field";
import { SettingsScreen } from "@/components/settings/settings-screen";
import { useIsMobile } from "@/hooks/use-mobile";

/** The profile: avatar, first and last name, handle and email address. On mobile its row shows the avatar and name, and its screen ends with deleting the account, which is last in the Account tab on larger screens */
export function ProfileSettings({
  account,
  lastName,
  handle,
  google,
}: {
  /** `name` is the first name */
  account: Account;
  lastName: string;
  /** Better Auth's `username`, shown after an @ */
  handle: string;
  /** Whether Google is connected, which the email address's dialog mentions */
  google: boolean;
}) {
  const t = useTranslations("ProfileSettings");
  const id = useId();
  const isMobile = useIsMobile();

  return (
    <SettingsScreen
      place="profile"
      title={t("title")}
      trigger={
        <ListButtonRow
          media={
            <AccountAvatar
              account={account}
              className="my-3.5 size-14 *:data-[slot=avatar-fallback]:text-xl"
            />
          }
          label={
            <span className="block truncate font-medium text-lg">
              {[account.name, lastName].filter(Boolean).join(" ") ||
                account.email}
            </span>
          }
          detail={`@${handle}`}
          chevron
        />
      }
    >
      <div className="flex flex-col gap-7">
        <AvatarField account={account} handle={handle} />
        <ListGroup>
          <NameField
            id={`${id}-first-name`}
            field="name"
            initialValue={account.name}
          />
          <NameField
            id={`${id}-last-name`}
            field="lastName"
            initialValue={lastName}
          />
        </ListGroup>
        <HandleField id={`${id}-handle`} initialValue={handle} />
        <ListGroup>
          <EmailField initialValue={account.email} google={google} />
        </ListGroup>
        {isMobile && <DeleteAccountSettings email={account.email} />}
      </div>
    </SettingsScreen>
  );
}
