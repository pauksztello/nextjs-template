"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useSavedValue } from "@/components/settings/use-saved-value";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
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

/**
 * The handle row: Better Auth's `username` after a muted @. A change can be refused, so it saves only
 * from the Save button, or Enter, once the server says it's free. Escape puts the saved one back
 */
export function HandleField({
  id,
  initialValue,
}: {
  id: string;
  initialValue: string;
}) {
  const t = useTranslations("ProfileSettings");
  const { setSaved, value, setValue, changed, revertOnEscape } =
    useSavedValue(initialValue);
  // The server's last answer, kept with the handle it's about
  const [checked, setChecked] = useState<{
    handle: string;
    answer: "available" | HandleRefusal;
  } | null>(null);
  const [pending, setPending] = useState(false);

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
  const canSave = !problem && answer === "available";

  const save = async () => {
    if (!canSave || pending) return;
    setPending(true);
    const result = await updateProfile({ username: value });
    setPending(false);

    if (!result.ok) {
      // Taken, or refused, between the check and the save
      if (result.error === "failed")
        toast.add({ title: t("saveError"), type: "error" });
      else setChecked({ handle: value, answer: result.error });
      return;
    }
    // The action already rendered the page again
    setSaved(value);
    toast.add({ title: t("handleUpdated"), type: "success" });
  };

  const message = problem
    ? t(problem, { min: HANDLE_MIN_LENGTH, max: HANDLE_MAX_LENGTH })
    : answer && answer !== "available"
      ? t(refusalMessages[answer])
      : null;

  return (
    <Field variant="settings" data-invalid={!!message}>
      <FieldContent>
        <FieldLabel htmlFor={id}>{t("handle")}</FieldLabel>
        <FieldDescription>{t("handleDescription")}</FieldDescription>
      </FieldContent>
      <InputGroup>
        <InputGroupInput
          id={id}
          value={value}
          // The plugin stores handles in lowercase. A pasted @ is the addon's
          onChange={(event) =>
            setValue(event.target.value.toLowerCase().replace(/^@/, ""))
          }
          onKeyDown={(event) => {
            if (event.key === "Enter") save();
            revertOnEscape(event);
          }}
          aria-invalid={!!message}
          readOnly={pending}
          autoComplete="username"
          spellCheck={false}
        />
        {/* After the input, as shadcn's docs ask for focus; shown before it */}
        <InputGroupAddon>
          <InputGroupText>@</InputGroupText>
        </InputGroupAddon>
        {/* Never a disabled button: the group dims itself, input and all, when anything in it is :disabled */}
        {checking && (
          <InputGroupAddon align="inline-end">
            <InputGroupText>
              <Spinner />
            </InputGroupText>
          </InputGroupAddon>
        )}
        {canSave && (
          <InputGroupAddon align="inline-end">
            {/* A word, not a ✓, which reads as already saved. save() ignores clicks while saving */}
            <InputGroupButton
              variant="default"
              size="xs"
              onClick={save}
              aria-label={t("saveHandle")}
            >
              {pending && <Spinner />}
              {t("save")}
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
      {message && <FieldError>{message}</FieldError>}
    </Field>
  );
}
