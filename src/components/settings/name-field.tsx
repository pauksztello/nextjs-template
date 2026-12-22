"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { SettingsInputRow } from "@/components/settings/settings-group";
import { useSavedValue } from "@/components/settings/use-saved-value";
import { Field, FieldContent, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSuccessToast } from "@/hooks/use-success-toast";
import { updateProfile } from "@/server/auth/actions";

// Better Auth's `name` holds the first name, and it requires one, so emptying it puts the saved one back
const fields = {
  name: {
    label: "firstName",
    updated: "firstNameUpdated",
    autoComplete: "given-name",
    required: true,
  },
  lastName: {
    label: "lastName",
    updated: "lastNameUpdated",
    autoComplete: "family-name",
    required: false,
  },
} as const;

/**
 * A profile row for a name, saved when the input loses focus or on Enter. Escape puts the saved name back.
 * Saving on leave, not as you type, so half-typed names never reach the account
 */
export function NameField({
  id,
  field,
  initialValue,
}: {
  id: string;
  field: keyof typeof fields;
  initialValue: string;
}) {
  const t = useTranslations("ProfileSettings");
  const { label, updated, autoComplete, required } = fields[field];
  const { saved, setSaved, value, setValue, onKeyDown } =
    useSavedValue(initialValue);
  const successToast = useSuccessToast();
  const [pending, startSaving] = useTransition();

  const save = () => {
    if (pending) return;
    const next = value.trim();
    if (next === saved || (required && !next)) {
      setValue(saved);
      return;
    }

    // A dropped connection rejects the call, and is a failed save like any other
    startSaving(async () => {
      const result = await updateProfile(
        field === "name" ? { name: next } : { lastName: next },
      ).catch(() => ({ ok: false }));

      if (!result.ok) {
        setValue(saved);
        toast.add({ title: t("saveError"), type: "error" });
        return;
      }
      // The action already rendered the page again, so places like the account menu show the new name
      setSaved(next);
      setValue(next);
      successToast(t(next ? updated : "lastNameRemoved"));
    });
  };

  const input = {
    id,
    value,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
      setValue(event.target.value),
    onBlur: save,
    onKeyDown,
    readOnly: pending,
    autoComplete,
  };

  if (useIsMobile()) {
    return (
      <SettingsInputRow
        label={t(label)}
        placeholder={t(required ? "required" : "optional")}
        {...input}
      />
    );
  }

  return (
    <Field variant="settings">
      <FieldContent>
        <FieldLabel htmlFor={id}>{t(label)}</FieldLabel>
      </FieldContent>
      <Input {...input} />
    </Field>
  );
}
