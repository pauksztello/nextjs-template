"use client";

import { useTranslations } from "next-intl";
import { ListGroup } from "@/components/list-group";
import { DeleteAccountDialog } from "@/components/settings/delete-account-dialog";

/** Deleting the account, in a group of its own that says what it does */
export function DeleteAccountSettings({ email }: { email: string }) {
  const t = useTranslations("DeleteAccountSettings");

  return (
    <ListGroup footer={t("description")}>
      <DeleteAccountDialog email={email} />
    </ListGroup>
  );
}
