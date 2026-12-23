"use client";

import { useLocale, useTranslations } from "next-intl";
import { startTransition, useActionState } from "react";
import { CodeField } from "@/components/auth/code-field";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import {
  NEW_CODE_INTENT,
  NewCodeButton,
} from "@/components/auth/new-code-button";
import { ListGroup, ListInputRow } from "@/components/list-group";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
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
  google,
  next,
}: {
  google: boolean;
  next?: string;
}) {
  const t = useTranslations("SignInForm");
  const tCode = useTranslations("EmailCode");
  const locale = useLocale();

  const [state, formAction, isPending] = useActionState<State, FormData>(
    async (state, formData) => {
      // Only the first step has the email field
      const email = String(formData.get("email") ?? state.email);

      // Back to the email, filled in, e.g. to fix a typo
      if (formData.get("intent") === "change-email") {
        return { email, codeSent: false };
      }

      try {
        if (!state.codeSent || formData.get("intent") === NEW_CODE_INTENT) {
          const { error } = await authClient.emailOtp.sendVerificationOtp(
            { email, type: "sign-in" },
            // The email is written in this language
            { headers: { "Accept-Language": locale } },
          );
          if (error) return { ...state, email, error: toCodeError(error) };
          return {
            email,
            codeSent: true,
            resendAt: nextResendAt(),
          };
        }

        const { data, error } = await authClient.signIn.emailOtp({
          email,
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
      } catch {
        // The server couldn't be reached
        return { ...state, email, error: "error" };
      }
      return state;
    },
    { email: "", codeSent: false },
  );

  const error = state.error && tCode(state.error);

  return (
    // React clears the fields after each submit, so the email comes back from `state`
    <form action={formAction} className="contents">
      {state.codeSent ? (
        <>
          <CodeField
            description={t("codeSent", { email: state.email })}
            error={error}
            autoSubmit
            readOnly={isPending}
          />
          <div className="flex flex-col gap-2">
            <SubmitButton disabled={isPending}>{t("signIn")}</SubmitButton>
            <NewCodeButton
              resendAt={state.resendAt}
              disabled={isPending}
              formAction={formAction}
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
              <div className="flex items-center gap-3 text-muted-foreground text-sm">
                <Separator className="flex-1" />
                {t("or")}
                <Separator className="flex-1" />
              </div>
            </>
          )}
          <ListGroup footer={t("description")} error={error}>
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
          <SubmitButton disabled={isPending}>{t("sendCode")}</SubmitButton>
        </>
      )}
    </form>
  );
}
