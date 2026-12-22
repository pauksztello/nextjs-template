"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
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
  sending,
  disabled,
  formAction,
}: {
  /** When another code can be sent, as a `Date.now()` time */
  resendAt: number | undefined;
  sending: boolean;
  disabled: boolean;
  /** Runs the form's action with NEW_CODE_INTENT, in the caller's transition so the caller knows it's sending */
  formAction: (formData: FormData) => void;
}) {
  const t = useTranslations("EmailCode");
  const resendIn = useCountdown(resendAt);

  return (
    <Button
      type="button"
      variant="ghost"
      size="lg"
      disabled={disabled || resendIn > 0}
      onClick={() => formAction(newCodeIntent)}
    >
      {sending && <Spinner data-icon="inline-start" />}
      {resendIn > 0 ? t("newCodeIn", { seconds: resendIn }) : t("newCode")}
    </Button>
  );
}
