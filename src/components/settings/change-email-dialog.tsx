"use client";

import { useTranslations } from "next-intl";
import { useActionState, useId, useTransition } from "react";
import { CodeInput } from "@/components/auth/code-input";
import {
  NEW_CODE_INTENT,
  NewCodeButton,
} from "@/components/auth/new-code-button";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogFooter,
} from "@/components/responsive-dialog";
import {
  SettingsGroup,
  SettingsInputRow,
} from "@/components/settings/settings-group";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useIsMobile } from "@/hooks/use-mobile";
import { emailAddress } from "@/lib/email-address";
import { type CodeError, nextResendAt } from "@/lib/email-code";
import {
  changeEmailWithCode,
  sendEmailChangeCode,
  sendPendingEmailCode,
} from "@/server/auth/actions";

/** Where the change is: asking for the new address, a code sent to the current one, or one sent to the new one */
type Step = "address" | "currentCode" | "pendingCode";

/** The address's own errors, as `ProfileSettings` messages; the rest are a code's */
const addressErrors = {
  invalid: "emailInvalid",
  same: "emailSame",
  taken: "emailTaken",
} as const;

type AddressError = keyof typeof addressErrors;

type State = {
  step: Step;
  /** The new address, once one is typed */
  pendingEmail: string;
  /** When "Send a new code" works again, as a `Date.now()` time */
  resendAt?: number;
  error?: CodeError | AddressError;
};

type Props = {
  current: string;
  /** Whether Google is connected, which keeps signing in to this account after the change */
  google: boolean;
  open: boolean;
  /** Closing it, by Cancel, Escape or outside */
  onClose: () => void;
  onDone: (email: string) => void;
};

/**
 * Changes the email address from `current`: asks for the new one, then confirms with a code from each, the current
 * address first. A dialog, or a drawer on mobile. Give it a new `key` each time it opens, so it starts over.
 * Like CodeConfirmForm, but with two codes and an address to ask for: stretching that form to steps would
 * complicate deleting and disconnecting Google, which need one code
 */
export function ChangeEmailDialog({
  current,
  google,
  open,
  onClose,
  onDone,
}: Props) {
  const t = useTranslations("ProfileSettings");
  const codeText = useTranslations("EmailCode");
  const inputId = useId();
  const isMobile = useIsMobile();
  const [isSendingNewCode, startSendingNewCode] = useTransition();

  const [state, formAction, isPending] = useActionState<State, FormData>(
    async (state, formData) => {
      const code = String(formData.get("code"));
      try {
        if (state.step === "address") {
          const typed = String(formData.get("email")).trim().toLowerCase();
          const parsed = emailAddress.safeParse(typed);
          // Kept in the field, to fix a typo in it
          if (!parsed.success)
            return { ...state, pendingEmail: typed, error: "invalid" };
          const pendingEmail = parsed.data;
          if (pendingEmail === current)
            return { ...state, pendingEmail, error: "same" };

          const { error } = await sendEmailChangeCode();
          if (error) return { ...state, pendingEmail, error };
          return {
            step: "currentCode",
            pendingEmail,
            resendAt: nextResendAt(),
          };
        }
        if (formData.get("intent") === NEW_CODE_INTENT) {
          const { error } = await sendEmailChangeCode();
          if (error) return { ...state, error };
          return { ...state, resendAt: nextResendAt(), error: undefined };
        }
        if (state.step === "currentCode") {
          const { error } = await sendPendingEmailCode(
            state.pendingEmail,
            code,
          );
          // The current address's code is used up, so another address starts over with a new one
          if (error === "taken") return { ...state, step: "address", error };
          if (error) return { ...state, error };
          return { step: "pendingCode", pendingEmail: state.pendingEmail };
        }
        const { error } = await changeEmailWithCode(state.pendingEmail, code);
        // A new pending-address code needs a new current-address code first, so that starts over too
        if (error === "newCodeNeeded")
          return { ...state, step: "address", error };
        if (error) return { ...state, error };
      } catch {
        // The server couldn't be reached, or failed
        return { ...state, error: "error" };
      }

      onDone(state.pendingEmail);
      return state;
    },
    { step: "address", pendingEmail: "" },
  );

  const { step, error } = state;
  const errorText =
    error &&
    (error in addressErrors
      ? t(addressErrors[error as AddressError])
      : codeText(error as CodeError));

  const input = {
    id: inputId,
    name: "email",
    type: "email",
    required: true,
    defaultValue: state.pendingEmail,
    "aria-invalid": !!error,
    readOnly: isPending,
    autoComplete: "email",
    spellCheck: false,
    // On mobile the keyboard would come up while the screen slides in
    autoFocus: !isMobile,
  };

  // Only for the current address: a new code for the pending one needs a new one from the current first.
  // On mobile under the main button, which follows the code there
  const newCodeButton = step === "currentCode" && (
    <NewCodeButton
      resendAt={state.resendAt}
      sending={isSendingNewCode}
      disabled={isPending}
      formAction={(formData) => startSendingNewCode(() => formAction(formData))}
    />
  );

  return (
    <ResponsiveDialog
      title={t("changeEmailTitle")}
      open={open}
      onOpenChange={(open) => !open && onClose()}
    >
      {/* Lays out its body and footer as the dialog's own. A new step is a new form, with an empty code field */}
      <form key={step} action={formAction} className="contents">
        <ResponsiveDialogBody>
          {step === "address" && isMobile ? (
            <SettingsGroup
              footer={
                error ? (
                  <FieldError>{errorText}</FieldError>
                ) : (
                  <>
                    <p>{t("changeEmailStart", { current })}</p>
                    {google && <p>{t("changeEmailGoogle")}</p>}
                  </>
                )
              }
            >
              <SettingsInputRow placeholder={t("changeEmailNew")} {...input} />
            </SettingsGroup>
          ) : step === "address" ? (
            <Field>
              <FieldLabel htmlFor={inputId}>{t("changeEmailNew")}</FieldLabel>
              <Input {...input} />
              <FieldDescription>
                {t("changeEmailStart", { current })}
              </FieldDescription>
              {google && (
                <FieldDescription>{t("changeEmailGoogle")}</FieldDescription>
              )}
            </Field>
          ) : (
            <>
              <FieldDescription>
                {step === "currentCode"
                  ? t("changeEmailCurrentCodeSent", { email: current })
                  : t("changeEmailPendingCodeSent", {
                      email: state.pendingEmail,
                    })}
              </FieldDescription>
              <Field>
                <FieldLabel htmlFor={inputId}>{codeText("code")}</FieldLabel>
                <CodeInput
                  id={inputId}
                  invalid={!!error}
                  readOnly={isPending}
                />
              </Field>
            </>
          )}
          {!isMobile && newCodeButton}
          {!(step === "address" && isMobile) && (
            <FieldError>{errorText}</FieldError>
          )}
        </ResponsiveDialogBody>
        <ResponsiveDialogFooter>
          <Button type="submit" disabled={isPending}>
            {isPending && !isSendingNewCode && (
              <Spinner data-icon="inline-start" />
            )}
            {
              {
                address: t("changeEmailSendCode"),
                currentCode: t("changeEmailContinue"),
                pendingCode: t("changeEmailConfirm"),
              }[step]
            }
          </Button>
          {isMobile && newCodeButton}
        </ResponsiveDialogFooter>
      </form>
    </ResponsiveDialog>
  );
}
