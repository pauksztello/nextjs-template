import { useTranslations } from "next-intl";
import { useId } from "react";
import type { Account } from "@/components/auth/account-avatar";
import { AvatarField } from "@/components/settings/avatar-field";
import { HandleField } from "@/components/settings/handle-field";
import { NameField } from "@/components/settings/name-field";
import {
  Field,
  FieldContent,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

/** The Account tab's Profile section: avatar, first and last name, handle and email. Names, handle and avatar save; the email doesn't yet */
export function ProfileSettings({
  account,
  lastName,
  handle,
}: {
  /** `name` is the first name */
  account: Account;
  lastName: string;
  /** Better Auth's `username`, shown after an @ */
  handle: string;
}) {
  const t = useTranslations("ProfileSettings");
  const id = useId();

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
      <NameField
        id={`${id}-first-name`}
        field="name"
        initialValue={account.name}
      />
      <FieldSeparator />
      <NameField
        id={`${id}-last-name`}
        field="lastName"
        initialValue={lastName}
      />
      <FieldSeparator />
      <HandleField id={`${id}-handle`} initialValue={handle} />
      <FieldSeparator />
      <Field variant="settings">
        <FieldContent>
          <FieldLabel htmlFor={`${id}-email`}>{t("email")}</FieldLabel>
        </FieldContent>
        <Input
          id={`${id}-email`}
          type="email"
          defaultValue={account.email}
          autoComplete="email"
        />
      </Field>
    </FieldSet>
  );
}
