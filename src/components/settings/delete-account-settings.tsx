"use client";

import { useTranslations } from "next-intl";
import { DeleteAccountDialog } from "@/components/settings/delete-account-dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";

/** The Account tab's last row, on larger screens: deleting the account, in red. Its button opens the dialog that confirms with a code */
export function DeleteAccountSettings({ email }: { email: string }) {
  const t = useTranslations("DeleteAccountSettings");

  return (
    // A fieldset for the settings text sizes, with no legend of its own
    <FieldSet variant="settings">
      <Field variant="settings">
        <FieldContent>
          <FieldTitle className="text-destructive">{t("title")}</FieldTitle>
          <FieldDescription>{t("description")}</FieldDescription>
        </FieldContent>
        <DeleteAccountDialog email={email} />
      </Field>
    </FieldSet>
  );
}
