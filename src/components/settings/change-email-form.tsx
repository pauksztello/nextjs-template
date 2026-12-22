"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { CodeField } from "@/components/auth/code-field";
import {
  NEW_CODE_INTENT,
  NewCodeButton,
} from "@/components/auth/new-code-button";
import { ListGroup, ListInputRow } from "@/components/list-group";
import { SubmitButton } from "@/components/submit-button";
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
  onDone: () => void;
};

/**
 * Changes the email address from `current`: asks for the new one, then confirms with a code from each, the current
 * address first. Inside a window, so closing that starts over.
 * Like CodeConfirmForm, but with two codes and an address to ask for: stretching that form to steps would
 * complicate deleting and disconnecting Google, which need one code
 */
export function ChangeEmailForm({ current, google, onDone }: Props) {
  const t = useTranslations("ProfileSettings");
  const codeText = useTranslations("EmailCode");

  const [state, formAction, isPending] = useActionState<State, FormData>(
    // biome-ignore lint/complexity/noExcessiveCognitiveComplexity: the steps read in order, and share their state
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

      onDone();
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

  return (
    // A new step is a new form, with an empty code field
    <form key={step} action={formAction} className="contents">
      {step === "address" ? (
        <ListGroup
          footer={
            <>
              <p>{t("changeEmailStart", { current })}</p>
              {google && <p>{t("changeEmailGoogle")}</p>}
            </>
          }
          error={errorText}
        >
          <ListInputRow
            placeholder={t("changeEmailNew")}
            name="email"
            type="email"
            required
            defaultValue={state.pendingEmail}
            aria-invalid={!!error}
            readOnly={isPending}
            autoComplete="email"
            spellCheck={false}
          />
        </ListGroup>
      ) : (
        <CodeField
          description={
            step === "currentCode"
              ? t("changeEmailCurrentCodeSent", { email: current })
              : t("changeEmailPendingCodeSent", { email: state.pendingEmail })
          }
          error={errorText}
          readOnly={isPending}
        />
      )}
      <div className="flex flex-col gap-2">
        <SubmitButton disabled={isPending}>
          {
            {
              address: t("changeEmailSendCode"),
              currentCode: t("changeEmailContinue"),
              pendingCode: t("changeEmailConfirm"),
            }[step]
          }
        </SubmitButton>
        {/* Only for the current address: a new code for the pending one needs a new one from the current first */}
        {step === "currentCode" && (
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
