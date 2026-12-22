"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { ChangeEmailDialog } from "@/components/settings/change-email-dialog";
import { SettingsButtonRow } from "@/components/settings/settings-group";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldTitle,
} from "@/components/ui/field";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSuccessToast } from "@/hooks/use-success-toast";

/** The email address row: the address under its label, and a Change button that opens the dialog asking for the new one */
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

  const dialog = (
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
  );

  if (useIsMobile()) {
    return (
      <>
        <SettingsButtonRow
          label={t("email")}
          value={email}
          chevron
          onClick={start}
        />
        {dialog}
      </>
    );
  }

  return (
    <Field variant="settings">
      <FieldContent>
        <FieldTitle>{t("email")}</FieldTitle>
        {/* Under the label, where a long address can wrap */}
        <FieldDescription className="break-all">{email}</FieldDescription>
      </FieldContent>
      <Button
        variant="outline"
        onClick={start}
        aria-label={t("changeEmailLabel")}
      >
        {t("changeEmail")}
      </Button>
      {dialog}
    </Field>
  );
}
