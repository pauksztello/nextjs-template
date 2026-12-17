"use client";

import { useTranslations } from "next-intl";
import { useActionState, useId, useTransition } from "react";
import { CodeInput } from "@/components/auth/code-input";
import {
  NEW_CODE_INTENT,
  NewCodeButton,
} from "@/components/auth/new-code-button";
import {
  ResponsiveDialogClose,
  ResponsiveDialogFooter,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { type CodeError, nextResendAt } from "@/lib/email-code";

type State = {
  codeSent: boolean;
  /** When "Send a new code" works again, as a `Date.now()` time */
  resendAt?: number;
  error?: CodeError;
};

type Props = {
  /** Sent first, and for a new code: does the thing, or emails a code (`codeSent`) when it needs one */
  start: () => Promise<{ codeSent?: true; error?: CodeError }>;
  /** Does the thing with the emailed code */
  confirm: (code: string) => Promise<{ error?: CodeError }>;
  /** Shown once it's done. The action rendered the page again, so the dialog this sits in usually goes */
  onDone: () => void;
  /** Above the code field, e.g. where the code went */
  codeSentText: string;
  submitLabel: string;
  /** The button once a code was sent, if it says something else then */
  confirmLabel?: string;
  /** Makes that button red, for what can't be undone */
  destructive?: boolean;
  /** Confirms as soon as the code is typed in. Not for what can't be undone */
  autoSubmit?: boolean;
};

/**
 * A dialog's form for an action confirmed with an emailed code: its button starts it, and when a code was sent, a code
 * field confirms it. Inside the dialog, so closing it starts over
 */
export function CodeConfirmForm({
  start,
  confirm,
  onDone,
  codeSentText,
  submitLabel,
  confirmLabel = submitLabel,
  destructive,
  autoSubmit,
}: Props) {
  const t = useTranslations("EmailCode");
  const inputId = useId();
  // Its own transition, so only its button shows the spinner
  const [isSendingNewCode, startSendingNewCode] = useTransition();

  const [state, formAction, isPending] = useActionState<State, FormData>(
    async (state, formData) => {
      try {
        if (!state.codeSent || formData.get("intent") === NEW_CODE_INTENT) {
          const { codeSent, error } = await start();
          if (error) return { ...state, error };
          if (codeSent) return { codeSent, resendAt: nextResendAt() };
        } else {
          const { error } = await confirm(String(formData.get("code")));
          if (error) return { ...state, error };
        }
      } catch {
        // The server couldn't be reached, or failed
        return { ...state, error: "error" };
      }

      onDone();
      return state;
    },
    { codeSent: false },
  );

  return (
    // Fills the drawer, so its footer sits at the bottom
    <form action={formAction} className="flex flex-1 flex-col gap-4">
      {/* The dialog has padding of its own, the drawer doesn't */}
      {(state.codeSent || state.error) && (
        <div className="grid gap-4 max-md:px-4 max-md:pt-4">
          {state.codeSent && (
            <>
              <FieldDescription>{codeSentText}</FieldDescription>
              <Field>
                <FieldLabel htmlFor={inputId}>{t("code")}</FieldLabel>
                <CodeInput
                  id={inputId}
                  invalid={!!state.error}
                  autoSubmit={autoSubmit}
                  readOnly={isPending}
                />
              </Field>
              <NewCodeButton
                resendAt={state.resendAt}
                sending={isSendingNewCode}
                disabled={isPending}
                formAction={(formData) =>
                  startSendingNewCode(() => formAction(formData))
                }
              />
            </>
          )}
          <FieldError>{state.error && t(state.error)}</FieldError>
        </div>
      )}
      <ResponsiveDialogFooter>
        <ResponsiveDialogClose render={<Button variant="outline" />}>
          {t("cancel")}
        </ResponsiveDialogClose>
        <Button
          type="submit"
          variant={destructive && state.codeSent ? "destructive" : "default"}
          disabled={isPending}
        >
          {isPending && !isSendingNewCode && (
            <Spinner data-icon="inline-start" />
          )}
          {state.codeSent ? confirmLabel : submitLabel}
        </Button>
      </ResponsiveDialogFooter>
    </form>
  );
}
