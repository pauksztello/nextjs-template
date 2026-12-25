"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { ListInputRow } from "@/components/list-group";
import { useRefresh } from "@/components/refresh-provider";
import { useSavedValue } from "@/components/settings/use-saved-value";
import { toast } from "@/components/ui/toast";
import { useSuccessToast } from "@/hooks/use-success-toast";
import { authClient } from "@/lib/auth-client";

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
  const refresh = useRefresh();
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
      const { error } = await authClient
        .updateUser(field === "name" ? { name: next } : { lastName: next })
        .catch(() => ({ error: true }));

      if (error) {
        setValue(saved);
        toast.add({ title: t("saveError"), type: "error" });
        return;
      }
      // So places like the account menu show the new name
      refresh();
      setSaved(next);
      setValue(next);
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
