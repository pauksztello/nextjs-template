import { useTranslations } from "next-intl";
import { useId } from "react";
import { FieldError } from "@/components/ui/field";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { useIsMobile } from "@/hooks/use-mobile";

/** Better Auth's emailOTP default, which src/server/auth/index.ts keeps */
const CODE_LENGTH = 6;

/** The emailed code, a box per digit, with where it went above and what's wrong below. Submits with its form as `code` */
export function CodeField({
  description,
  error,
  autoSubmit,
  readOnly,
}: {
  /** Where the code went */
  description: string;
  error?: string;
  /** Submits the form once the last digit is in */
  autoSubmit?: boolean;
  /** While the form submits, so a paste can't submit it again. Unlike `disabled`, keeps the focus */
  readOnly?: boolean;
}) {
  const t = useTranslations("EmailCode");
  const isMobile = useIsMobile();
  const id = useId();
  const errorId = useId();

  return (
    <div className="flex flex-col gap-4">
      <p className="px-(--inset) text-pretty text-muted-foreground text-sm">
        {description}
      </p>
      <label htmlFor={id} className="sr-only">
        {t("code")}
      </label>
      <InputOTP
        id={id}
        name="code"
        length={CODE_LENGTH}
        required
        autoSubmit={autoSubmit}
        readOnly={readOnly}
      >
        <InputOTPGroup>
          {Array.from({ length: CODE_LENGTH }, (_, index) => (
            <InputOTPSlot
              // The slots never move, so their place is their key
              key={index}
              index={index}
              aria-describedby={error ? errorId : undefined}
              aria-invalid={error ? true : undefined}
              // It appears once a code is sent, so typing it can start right away. On mobile the keyboard waits for a tap
              autoFocus={index === 0 && !isMobile}
            />
          ))}
        </InputOTPGroup>
      </InputOTP>
      {error && (
        <FieldError id={errorId} className="px-(--inset)">
          {error}
        </FieldError>
      )}
    </div>
  );
}
