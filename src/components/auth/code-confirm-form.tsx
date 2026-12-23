"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { CodeField } from "@/components/auth/code-field";
import {
  NEW_CODE_INTENT,
  NewCodeButton,
} from "@/components/auth/new-code-button";
import { SubmitButton } from "@/components/submit-button";
import { WindowText } from "@/components/window";
import { type CodeError, nextResendAt } from "@/lib/email-code";

type State = {
  codeSent: boolean;
  /** When "Send a new code" works again, as a `Date.now()` time */
  resendAt?: number;
  error?: CodeError;
};

type Props = {
  /** Emails the code, first and for a new one */
  sendCode: () => Promise<{ error?: CodeError }>;
  /** Does the thing with the emailed code */
  confirm: (code: string) => Promise<{ error?: CodeError }>;
  /** Shown once it's done. The action rendered the page again, so the dialog this sits in usually goes */
  onDone: () => void;
  /** Above the code field, e.g. where the code went */
  codeSentText: string;
  /** The button before a code was sent */
  sendLabel: string;
  /** The button once a code was sent */
  confirmLabel: string;
  /** Makes that button red, for what can't be undone */
  destructive?: boolean;
};

/**
 * A dialog's form for an action confirmed with an emailed code: its button sends the code, then a code field confirms
 * it, on its button and not as soon as it's typed in. Inside the dialog, so closing it starts over
 */
export function CodeConfirmForm({
  sendCode,
  confirm,
  onDone,
  codeSentText,
  sendLabel,
  confirmLabel,
  destructive,
}: Props) {
  const t = useTranslations("EmailCode");

  const [state, formAction, isPending] = useActionState<State, FormData>(
    async (state, formData) => {
      try {
        if (!state.codeSent || formData.get("intent") === NEW_CODE_INTENT) {
          const { error } = await sendCode();
          if (error) return { ...state, error };
          return { codeSent: true, resendAt: nextResendAt() };
        }
        const { error } = await confirm(String(formData.get("code")));
        if (error) return { ...state, error };
      } catch {
        // The server couldn't be reached, or failed
        return { ...state, error: "error" };
      }

      onDone();
      return state;
    },
    { codeSent: false },
  );

  const error = state.error && t(state.error);

  return (
    <form action={formAction} className="contents">
      {state.codeSent ? (
        <CodeField
          description={codeSentText}
          error={error}
          readOnly={isPending}
        />
      ) : (
        error && <WindowText error>{error}</WindowText>
      )}
      <div className="flex flex-col gap-2">
        <SubmitButton
          variant={destructive && state.codeSent ? "destructive" : "default"}
          disabled={isPending}
        >
          {state.codeSent ? confirmLabel : sendLabel}
        </SubmitButton>
        {state.codeSent && (
          <NewCodeButton
            resendAt={state.resendAt}
            disabled={isPending}
            formAction={formAction}
          />
        )}
      </div>
    </form>
  );
}
