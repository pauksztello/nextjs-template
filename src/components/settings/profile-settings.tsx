"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { Account } from "@/components/auth/account-avatar";
import { ListButtonRow, ListGroup } from "@/components/list-group";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { AccountRow } from "@/components/settings/account-row";
import { AvatarField } from "@/components/settings/avatar-field";
import { ChangeEmailForm } from "@/components/settings/change-email-form";
import { DeleteAccountSettings } from "@/components/settings/delete-account-settings";
import { HandleField } from "@/components/settings/handle-field";
import { NameField } from "@/components/settings/name-field";
import { SettingsScreen } from "@/components/settings/settings-screen";
import { useSuccessToast } from "@/hooks/use-success-toast";

/** The first and last name, or the email address without either. `account.name` is the first name */
export const displayName = (account: Account, lastName: string) =>
  [account.name, lastName].filter(Boolean).join(" ") || account.email;

/** The profile: avatar, first and last name, handle and email address. Deleting the account comes last. On mobile its row shows the avatar and name */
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
  const tDialog = useTranslations("SettingsDialog");
  const id = useId();

  return (
    <SettingsScreen
      place="profile"
      title={tDialog("profile")}
      row={
        <AccountRow
          account={account}
          name={displayName(account, lastName)}
          detail={`@${handle}`}
        />
      }
    >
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
        <EmailRow email={account.email} google={google} />
      </ListGroup>
      <DeleteAccountSettings email={account.email} />
    </SettingsScreen>
  );
}

/** Opens the window that changes the email address */
function EmailRow({ email, google }: { email: string; google: boolean }) {
  const t = useTranslations("ProfileSettings");
  const successToast = useSuccessToast();
  const [open, setOpen] = useState(false);

  return (
    <ResponsiveDialog
      title={t("changeEmailTitle")}
      open={open}
      onOpenChange={setOpen}
      trigger={<ListButtonRow label={t("email")} value={email} chevron />}
    >
      <ChangeEmailForm
        current={email}
        google={google}
        onDone={() => {
          setOpen(false);
          successToast(t("emailUpdated"));
        }}
      />
    </ResponsiveDialog>
  );
}
