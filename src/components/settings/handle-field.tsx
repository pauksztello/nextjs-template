"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { ListGroup, ListInputRow } from "@/components/list-group";
import { useSavedValue } from "@/components/settings/use-saved-value";
import { FieldError } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useSuccessToast } from "@/hooks/use-success-toast";
import {
  HANDLE_MAX_LENGTH,
  HANDLE_MIN_LENGTH,
  HANDLE_PATTERN,
} from "@/lib/handle-rules";
import {
  checkHandle,
  type HandleRefusal,
  updateProfile,
} from "@/server/auth/actions";

/** The plugin's rules, checked here first so the server is only asked about handles it could accept */
function problemWith(handle: string) {
  if (handle.length < HANDLE_MIN_LENGTH) return "handleTooShort";
  if (handle.length > HANDLE_MAX_LENGTH) return "handleTooLong";
  if (!HANDLE_PATTERN.test(handle)) return "handleInvalid";
  return null;
}

// `invalid` from the server, for a handle fine by the rules above, means its words: reserved or rude
const refusalMessages = {
  taken: "handleTaken",
  invalid: "handleNotAllowed",
  failed: "handleCheckFailed",
} as const satisfies Record<HandleRefusal, string>;

type Reason =
  | NonNullable<ReturnType<typeof problemWith>>
  | (typeof refusalMessages)[HandleRefusal];

/**
 * The handle row: Better Auth's `username` after a muted @. Says whether a handle is free as you type, and saves it
 * like the names, on leaving the input or Enter. One that can't be had puts the saved one back and says why.
 * Escape puts the saved one back too
 */
export function HandleField({
  id,
  initialValue,
}: {
  id: string;
  initialValue: string;
}) {
  const t = useTranslations("ProfileSettings");
  const { saved, setSaved, value, setValue, changed, onKeyDown } =
    useSavedValue(initialValue);
  // The server's last answer, kept with the handle it's about
  const [checked, setChecked] = useState<{
    handle: string;
    answer: "available" | HandleRefusal;
  } | null>(null);
  // A handle that was left but not saved, and why
  const [notSaved, setNotSaved] = useState<{
    handle: string;
    reason: Reason;
  } | null>(null);
  const successToast = useSuccessToast();
  const [pending, startSaving] = useTransition();

  const problem = changed ? problemWith(value) : null;

  // Asks after a pause in typing. A dropped connection ends the spinner too
  useEffect(() => {
    if (!changed || problem) return;
    const timeout = setTimeout(async () => {
      const answer = await checkHandle(value).catch(() => "failed" as const);
      setChecked({ handle: value, answer });
    }, 400);
    return () => clearTimeout(timeout);
  }, [value, changed, problem]);

  // Until the answer is about what's in the input
  const checking = changed && !problem && checked?.handle !== value;
  const answer = changed && !checking ? checked?.answer : undefined;
  const refusal =
    answer && answer !== "available" ? refusalMessages[answer] : null;

  const keepSaved = (reason: Reason) => {
    setNotSaved({ handle: value, reason });
    setValue(saved);
  };

  const save = () => {
    if (!changed || pending) return;
    if (problem) return keepSaved(problem);
    // A failed check doesn't stop the save: the server decides then
    if (refusal && refusal !== "handleCheckFailed") return keepSaved(refusal);

    // A dropped connection rejects the call, and is a failed save like any other
    startSaving(async () => {
      const result = await updateProfile({ username: value }).catch(
        () => ({ ok: false, error: "failed" }) as const,
      );

      if (!result.ok) {
        if (result.error === "failed") {
          setValue(saved);
          toast.add({ title: t("saveError"), type: "error" });
        } else {
          // Taken, or refused, before the check could say so
          keepSaved(refusalMessages[result.error]);
        }
        return;
      }
      // The action already rendered the page again
      setSaved(value);
      successToast(t("handleUpdated"));
    });
  };

  const message = problem
    ? t(problem, { min: HANDLE_MIN_LENGTH, max: HANDLE_MAX_LENGTH })
    : refusal
      ? t(refusal)
      : notSaved
        ? t("handleNotSaved", {
            handle: notSaved.handle,
            reason: t(notSaved.reason, {
              min: HANDLE_MIN_LENGTH,
              max: HANDLE_MAX_LENGTH,
            }),
          })
        : null;

  return (
    <ListGroup
      footer={
        message ? <FieldError>{message}</FieldError> : t("handleDescription")
      }
    >
      <ListInputRow
        id={id}
        label={t("handle")}
        placeholder={t("required")}
        prefix="@"
        suffix={(checking || pending) && <Spinner />}
        value={value}
        // The plugin stores handles in lowercase. A pasted @ is the one already shown
        onChange={(event) => {
          setNotSaved(null);
          setValue(event.target.value.toLowerCase().replace(/^@/, ""));
        }}
        onBlur={save}
        onKeyDown={onKeyDown}
        aria-invalid={!!message}
        readOnly={pending}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
      />
    </ListGroup>
  );
}
