"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useId } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { getPathname } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

type State = { email: string; codeSent: boolean; error?: string };

const { INVALID_OTP, OTP_EXPIRED, TOO_MANY_ATTEMPTS } = authClient.$ERROR_CODES;

/**
 * Sends a code by email, then signs in with it. A new email gets an account, so this is also sign-up.
 * Opens `?next=` afterwards, e.g. `/sign-in?next=/about`, or the home page
 */
export function SignInForm() {
  const t = useTranslations("SignInForm");
  const locale = useLocale();
  const inputId = useId();

  const [state, formAction, isPending] = useActionState<State, FormData>(
    async (state, formData) => {
      if (formData.get("intent") === "new-code") {
        return { email: state.email, codeSent: false };
      }

      if (!state.codeSent) {
        const email = String(formData.get("email"));
        const { error } = await authClient.emailOtp.sendVerificationOtp(
          { email, type: "sign-in" },
          // The email is written in this language
          { headers: { "Accept-Language": locale } },
        );
        return {
          email,
          codeSent: !error,
          error: error ? t("error") : undefined,
        };
      }

      const { data, error } = await authClient.signIn.emailOtp({
        email: state.email,
        otp: String(formData.get("code")),
        locale, // Saved for new users only
      });
      if (error) {
        const message =
          error.code === INVALID_OTP.code
            ? "wrongCode"
            : error.code === OTP_EXPIRED.code ||
                error.code === TOO_MANY_ATTEMPTS.code
              ? "newCodeNeeded"
              : "error";
        return { ...state, error: t(message) };
      }

      // A full page load: the account's language may differ, and each language has its own layout
      window.location.assign(
        getPathname({ locale: data.user.locale, href: nextPath() }),
      );
      return state;
    },
    { email: "", codeSent: false },
  );

  return (
    // React clears the fields after each submit, so the email comes back from `state`
    <form action={formAction}>
      <FieldGroup>
        {state.codeSent ? (
          <>
            <FieldDescription>
              {t("codeSent", { email: state.email })}
            </FieldDescription>
            <Field>
              <FieldLabel htmlFor={inputId}>{t("code")}</FieldLabel>
              <Input
                id={inputId}
                name="code"
                required
                autoComplete="one-time-code"
                inputMode="numeric"
                // It replaces the button that was just pressed, which had focus
                autoFocus
              />
            </Field>
            <Button type="submit" disabled={isPending}>
              {t("signIn")}
            </Button>
            <Button
              type="submit"
              name="intent"
              value="new-code"
              formNoValidate
              variant="ghost"
            >
              {t("newCode")}
            </Button>
          </>
        ) : (
          <>
            <FieldDescription>{t("description")}</FieldDescription>
            <Field>
              <FieldLabel htmlFor={inputId}>{t("email")}</FieldLabel>
              <Input
                id={inputId}
                name="email"
                type="email"
                required
                autoComplete="email"
                defaultValue={state.email}
              />
            </Field>
            <Button type="submit" disabled={isPending}>
              {t("sendCode")}
            </Button>
          </>
        )}
        <FieldError>{state.error}</FieldError>
      </FieldGroup>
    </form>
  );
}

/** `?next=` without the language, if it's a page on this site */
function nextPath() {
  const next = new URLSearchParams(window.location.search).get("next") ?? "/";
  const url = new URL(next, window.location.origin);

  return url.origin === window.location.origin
    ? url.pathname + url.search
    : "/";
}
