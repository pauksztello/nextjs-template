"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { MobileSheet } from "@/components/mobile-sheet";
import { AvatarField } from "@/components/settings/avatar-field";
import { DeleteAccountDialog } from "@/components/settings/delete-account-dialog";
import { EmailField } from "@/components/settings/email-field";
import { HandleField } from "@/components/settings/handle-field";
import { NameField } from "@/components/settings/name-field";
import {
  SettingsButtonRow,
  SettingsGroup,
} from "@/components/settings/settings-group";
import { useSettingsScreen } from "@/components/settings/settings-place";
import {
  Field,
  FieldContent,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { useIsMobile } from "@/hooks/use-mobile";

/** The Account tab's Profile section: avatar, first and last name, handle and email address. On mobile, a row with the avatar and name that opens them, and deleting the account */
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
  const screen = useSettingsScreen("profile");
  const firstNameField = (
    <NameField
      id={`${id}-first-name`}
      field="name"
      initialValue={account.name}
    />
  );
  const lastNameField = (
    <NameField
      id={`${id}-last-name`}
      field="lastName"
      initialValue={lastName}
    />
  );
  const handleField = <HandleField id={`${id}-handle`} initialValue={handle} />;
  const emailField = (
    <EmailField initialValue={account.email} google={google} />
  );

  if (useIsMobile()) {
    return (
      <MobileSheet
        title={t("title")}
        {...screen}
        trigger={
          <SettingsButtonRow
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
          <SettingsGroup>
            {firstNameField}
            {lastNameField}
          </SettingsGroup>
          {handleField}
          <SettingsGroup>{emailField}</SettingsGroup>
          <SettingsGroup>
            <DeleteAccountDialog email={account.email} />
          </SettingsGroup>
        </div>
      </MobileSheet>
    );
  }

  return (
    <FieldSet variant="settings">
      <FieldLegend>{t("title")}</FieldLegend>
      <Field variant="settings">
        <FieldContent>
          <FieldTitle>{t("avatar")}</FieldTitle>
        </FieldContent>
        <AvatarField account={account} handle={handle} />
      </Field>
      <FieldSeparator />
      {firstNameField}
      <FieldSeparator />
      {lastNameField}
      <FieldSeparator />
      {handleField}
      <FieldSeparator />
      {emailField}
    </FieldSet>
  );
}
