"use client";

import { useTranslations } from "next-intl";
import { startTransition, useEffect, useState, useTransition } from "react";
import { ListGroup, ListInputRow } from "@/components/list-group";
import { useSavedValue } from "@/components/settings/use-saved-value";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useSuccessToast } from "@/hooks/use-success-toast";
import { authClient } from "@/lib/auth-client";
import {
  HANDLE_MAX_LENGTH,
  HANDLE_MIN_LENGTH,
  HANDLE_PATTERN,
  type HandleRefusal,
  toHandleRefusal,
} from "@/lib/handle-rules";
import { updateProfile } from "@/server/auth/actions";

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

/** Whether a handle can be had. A request, not a Server Action: those run one at a time, so a save would wait for it */
async function checkHandle(
  username: string,
): Promise<"available" | HandleRefusal> {
  const { data, error } = await authClient.isUsernameAvailable({ username });
  if (error) return toHandleRefusal(error.code);
  return data.available ? "available" : "taken";
}

/**
 * The handle row: Better Auth's `username` after a muted @. Says whether a handle is free as you type, and saves it
 * like the names, on leaving the input or Enter. One that can't be had puts the saved one back and says why.
 * Escape puts the saved one back too
 */
export function HandleField({ id, saved }: { id: string; saved: string }) {
  const t = useTranslations("ProfileSettings");
  const { value, setValue, reset, changed, onKeyDown } = useSavedValue(saved);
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

  // Asks after a pause in typing. A dropped connection ends the spinner too. An answer that comes after more typing
  // is ignored, or it could replace a newer one. Not while saving, when the handle may be this account's by then, and
  // so taken
  useEffect(() => {
    if (!changed || problem || pending) return;
    let ignore = false;
    const timeout = setTimeout(async () => {
      const answer = await checkHandle(value).catch(() => "failed" as const);
      if (!ignore) setChecked({ handle: value, answer });
    }, 400);
    return () => {
      ignore = true;
      clearTimeout(timeout);
    };
  }, [value, changed, problem, pending]);

  // Only an answer about what's in the input counts
  const answer =
    changed && !problem && checked?.handle === value
      ? checked.answer
      : undefined;
  const checking = changed && !problem && !answer;
  const refusal =
    answer && answer !== "available" ? refusalMessages[answer] : null;

  const keepSaved = (reason: Reason) => {
    setNotSaved({ handle: value, reason });
    reset();
  };

  const save = () => {
    if (!changed || pending) return;
    if (problem) return keepSaved(problem);
    // A failed check doesn't stop the save: the server decides then
    if (refusal && refusal !== "handleCheckFailed") return keepSaved(refusal);

    // A dropped connection rejects the call, and is a failed save like any other
    startSaving(async () => {
      const { error } = await updateProfile({ username: value }).catch(() => ({
        error: "failed" as const,
      }));

      if (error) {
        if (error === "failed") {
          reset();
          toast.add({ title: t("saveError"), type: "error" });
        } else {
          // Taken, or refused, before the check could say so
          keepSaved(refusalMessages[error]);
        }
        return;
      }
      // Together with the page's new handle. Without a transition, the old one could show in between
      startTransition(reset);
      successToast(t("handleUpdated"));
    });
  };

  const explain = (reason: Reason) =>
    t(reason, { min: HANDLE_MIN_LENGTH, max: HANDLE_MAX_LENGTH });
  const reason = problem ?? refusal;
  let message: string | undefined;
  if (reason) {
    message = explain(reason);
  } else if (notSaved) {
    message = t("handleNotSaved", {
      handle: notSaved.handle,
      reason: explain(notSaved.reason),
    });
  }

  return (
    <ListGroup footer={t("handleDescription")} error={message}>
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
