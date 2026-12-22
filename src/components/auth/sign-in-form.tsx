"use client";

import { useLocale, useTranslations } from "next-intl";
import { startTransition, useActionState, useTransition } from "react";
import { CodeField } from "@/components/auth/code-field";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import {
  NEW_CODE_INTENT,
  NewCodeButton,
} from "@/components/auth/new-code-button";
import { ListGroup, ListInputRow } from "@/components/list-group";
import { Button } from "@/components/ui/button";
import { FieldError, FieldSeparator } from "@/components/ui/field";
import { Spinner } from "@/components/ui/spinner";
import { getPathname } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { type CodeError, nextResendAt, toCodeError } from "@/lib/email-code";
import { currentNextPath } from "@/lib/next-path";

type State = {
  email: string;
  codeSent: boolean;
  /** When another code can be sent, as a `Date.now()` time */
  resendAt?: number;
  error?: CodeError;
};

/** What "Use a different email" submits */
const changeEmail = new FormData();
changeEmail.set("intent", "change-email");

/**
 * Sends a code by email, then signs in with it. A new email gets an account, so this is also sign-up.
 * Opens `next` afterwards, a page on this site without the language. Left out, it's the URL's `?next=`, e.g.
 * `/sign-in?next=/about`, or the home page.
 * With `google`, "Continue with Google" comes first: pass `googleSignInEnabled` from src/server/auth
 */
export function SignInForm({
  google = false,
  next,
}: {
  google?: boolean;
  next?: string;
}) {
  const t = useTranslations("SignInForm");
  const tCode = useTranslations("EmailCode");
  const locale = useLocale();
  // Its own transition, so only its button shows the spinner
  const [isSendingNewCode, startSendingNewCode] = useTransition();

  const [state, formAction, isPending] = useActionState<State, FormData>(
    async (state, formData) => {
      // Back to the email, filled in, e.g. to fix a typo
      if (formData.get("intent") === "change-email") {
        return { email: state.email, codeSent: false };
      }

      if (!state.codeSent || formData.get("intent") === NEW_CODE_INTENT) {
        const email = state.codeSent
          ? state.email
          : String(formData.get("email"));
        const { error } = await authClient.emailOtp.sendVerificationOtp(
          { email, type: "sign-in" },
          // The email is written in this language
          { headers: { "Accept-Language": locale } },
        );
        if (error) return { ...state, error: toCodeError(error) };
        return {
          email,
          codeSent: true,
          resendAt: nextResendAt(),
        };
      }

      const { data, error } = await authClient.signIn.emailOtp({
        email: state.email,
        otp: String(formData.get("code")),
        locale, // Saved for new users only
      });
      if (error) return { ...state, error: toCodeError(error) };

      // A full page load: the account's language may differ, and each language has its own layout.
      // Replacing takes `/sign-in` out of history, so Back doesn't show it to a signed-in visitor
      window.location.replace(
        getPathname({
          locale: data.user.locale,
          href: next ?? currentNextPath(),
        }),
      );
      return state;
    },
    { email: "", codeSent: false },
  );

  const error = state.error && tCode(state.error);

  return (
    // React clears the fields after each submit, so the email comes back from `state`
    <form action={formAction} className="flex flex-col gap-5">
      {state.codeSent ? (
        <>
          <CodeField
            description={t("codeSent", { email: state.email })}
            error={error}
            autoSubmit
            readOnly={isPending}
          />
          <div className="flex flex-col gap-2">
            <Button type="submit" size="lg" disabled={isPending}>
              {isPending && !isSendingNewCode && <Spinner />}
              {t("signIn")}
            </Button>
            <NewCodeButton
              resendAt={state.resendAt}
              sending={isSendingNewCode}
              disabled={isPending}
              formAction={(formData) =>
                startSendingNewCode(() => formAction(formData))
              }
            />
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={isPending}
              onClick={() => startTransition(() => formAction(changeEmail))}
            >
              {t("changeEmail")}
            </Button>
          </div>
        </>
      ) : (
        <>
          {google && (
            <>
              <GoogleSignInButton disabled={isPending} next={next} />
              <FieldSeparator>{t("or")}</FieldSeparator>
            </>
          )}
          <ListGroup
            footer={error ? <FieldError>{error}</FieldError> : t("description")}
          >
            <ListInputRow
              placeholder={t("email")}
              name="email"
              type="email"
              required
              autoComplete="email"
              defaultValue={state.email}
              aria-invalid={!!error}
            />
          </ListGroup>
          <Button type="submit" size="lg" disabled={isPending}>
            {isPending && <Spinner />}
            {t("sendCode")}
          </Button>
        </>
      )}
    </form>
  );
}
