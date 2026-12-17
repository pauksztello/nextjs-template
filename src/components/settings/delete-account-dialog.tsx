"use client";

import { Delete02Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { useActionState, useId, useTransition } from "react";
import { CodeInput } from "@/components/auth/code-input";
import {
  NEW_CODE_INTENT,
  NewCodeButton,
} from "@/components/auth/new-code-button";
import { Icon } from "@/components/icon";
import {
  ResponsiveDialog,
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
import { toast } from "@/components/ui/toast";
import { type CodeError, nextResendAt } from "@/lib/email-code";
import { deleteAccountWithCode, sendDeletionCode } from "@/server/auth/actions";

type State = {
  codeSent: boolean;
  /** When "Send a new code" works again, as a `Date.now()` time */
  resendAt?: number;
  error?: CodeError;
};

/** Asks for a code by email, then deletes the account with it. Inside the dialog, so closing it starts over */
function DeleteAccountForm({ email }: { email: string }) {
  const t = useTranslations("DeleteAccountSettings");
  const tCode = useTranslations("EmailCode");
  const inputId = useId();
  // Its own transition, so only its button shows the spinner
  const [isSendingNewCode, startSendingNewCode] = useTransition();

  const [state, formAction, isPending] = useActionState<State, FormData>(
    async (state, formData) => {
      try {
        if (!state.codeSent || formData.get("intent") === NEW_CODE_INTENT) {
          const { error } = await sendDeletionCode();
          if (error) return { ...state, error };
          return { codeSent: true, resendAt: nextResendAt() };
        }

        const { error } = await deleteAccountWithCode(
          String(formData.get("code")),
        );
        if (error) return { ...state, error };
      } catch {
        // The server couldn't be reached, or failed
        return { ...state, error: "error" };
      }

      // The action rendered the page again, signed out, so this dialog goes with the Account tab's profile
      toast.add({ title: t("deleted"), type: "success" });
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
              <FieldDescription>{t("codeSent", { email })}</FieldDescription>
              <Field>
                <FieldLabel htmlFor={inputId}>{tCode("code")}</FieldLabel>
                {/* No auto-submit: deleting waits for the button */}
                <CodeInput
                  id={inputId}
                  invalid={!!state.error}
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
          <FieldError>{state.error && tCode(state.error)}</FieldError>
        </div>
      )}
      <ResponsiveDialogFooter>
        <ResponsiveDialogClose render={<Button variant="outline" />}>
          {t("cancel")}
        </ResponsiveDialogClose>
        <Button
          type="submit"
          variant={state.codeSent ? "destructive" : "default"}
          disabled={isPending}
        >
          {isPending && !isSendingNewCode && (
            <Spinner data-icon="inline-start" />
          )}
          {state.codeSent ? t("confirm") : t("sendCode")}
        </Button>
      </ResponsiveDialogFooter>
    </form>
  );
}

/** The Delete account button, opening a dialog, or a drawer on mobile, that confirms it with a code sent to `email` */
export function DeleteAccountDialog({ email }: { email: string }) {
  const t = useTranslations("DeleteAccountSettings");

  return (
    <ResponsiveDialog
      title={t("dialogTitle")}
      description={t("dialogDescription")}
      // As high as the settings drawer it opens from
      classNames={{ drawer: "h-[80dvh] max-h-none" }}
      trigger={
        <Button variant="destructive">
          <Icon icon={Delete02Icon} data-icon="inline-start" />
          {t("title")}
        </Button>
      }
    >
      <DeleteAccountForm email={email} />
    </ResponsiveDialog>
  );
}
