"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { ListButtonRow } from "@/components/list-group";
import { ChangeEmailDialog } from "@/components/settings/change-email-dialog";
import { useSuccessToast } from "@/hooks/use-success-toast";

/** The email address row, which opens the dialog or screen asking for a new one */
export function EmailField({
  initialValue,
  google,
}: {
  initialValue: string;
  /** Whether Google is connected, for the dialog to say it stays */
  google: boolean;
}) {
  const t = useTranslations("ProfileSettings");
  const successToast = useSuccessToast();
  const [email, setEmail] = useState(initialValue);
  const [open, setOpen] = useState(false);
  // A new dialog each time it opens, so it starts over
  const [attempt, setAttempt] = useState(0);

  const start = () => {
    setAttempt((attempt) => attempt + 1);
    setOpen(true);
  };

  return (
    <>
      <ListButtonRow label={t("email")} value={email} chevron onClick={start} />
      <ChangeEmailDialog
        key={attempt}
        current={email}
        google={google}
        open={open}
        onClose={() => setOpen(false)}
        onDone={(newEmail) => {
          setEmail(newEmail);
          setOpen(false);
          successToast(t("emailUpdated"));
        }}
      />
    </>
  );
}
