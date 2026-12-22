"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useCountdown } from "@/hooks/use-countdown";

/** The `intent` "Send a new code" submits, for the form's action to tell it from the code */
export const NEW_CODE_INTENT = "new-code";

const newCodeIntent = new FormData();
newCodeIntent.set("intent", NEW_CODE_INTENT);

/**
 * "Send a new code", counting down to `resendAt` first. Not a submit button: Enter and the code's auto-submit
 * submit with the form's first one, which has to send the code
 */
export function NewCodeButton({
  resendAt,
  disabled,
  formAction,
}: {
  /** When another code can be sent, as a `Date.now()` time */
  resendAt: number | undefined;
  disabled: boolean;
  /** The form's, which gets NEW_CODE_INTENT */
  formAction: (formData: FormData) => void;
}) {
  const t = useTranslations("EmailCode");
  const resendIn = useCountdown(resendAt);
  // Its own, so only this button shows the spinner
  const [isSending, startSending] = useTransition();

  return (
    <Button
      type="button"
      variant="ghost"
      size="lg"
      pending={isSending}
      disabled={disabled || resendIn > 0}
      onClick={() => startSending(() => formAction(newCodeIntent))}
    >
      {resendIn > 0 ? t("newCodeIn", { seconds: resendIn }) : t("newCode")}
    </Button>
  );
}
