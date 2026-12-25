"use client";

import { useTranslations } from "next-intl";
import { startTransition, useTransition } from "react";
import { ListInputRow } from "@/components/list-group";
import { useSavedValue } from "@/components/settings/use-saved-value";
import { toast } from "@/components/ui/toast";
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
  saved,
}: {
  id: string;
  field: keyof typeof fields;
  saved: string;
}) {
  const t = useTranslations("ProfileSettings");
  const { label, updated, autoComplete, required } = fields[field];
  const { value, setValue, reset, onKeyDown } = useSavedValue(saved);
  const successToast = useSuccessToast();
  const [pending, startSaving] = useTransition();

  const save = () => {
    if (pending) return;
    const next = value.trim();
    if (next === saved || (required && !next)) {
      reset();
      return;
    }

    // A dropped connection rejects the call, and is a failed save like any other
    startSaving(async () => {
      const { error } = await updateProfile(
        field === "name" ? { name: next } : { lastName: next },
      ).catch(() => ({ error: "failed" }));

      if (error) {
        reset();
        toast.add({ title: t("saveError"), type: "error" });
        return;
      }
      // Together with the page's new name. Without a transition, the old one could show in between
      startTransition(reset);
      successToast(t(next ? updated : "lastNameRemoved"));
    });
  };

  return (
    <ListInputRow
      id={id}
      label={t(label)}
      placeholder={t(required ? "required" : "optional")}
      value={value}
      onChange={(event) => setValue(event.target.value)}
      onBlur={save}
      onKeyDown={onKeyDown}
      readOnly={pending}
      autoComplete={autoComplete}
    />
  );
}
