import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { useIsMobile } from "@/hooks/use-mobile";

/** Better Auth's emailOTP default, which src/server/auth/index.ts keeps */
const CODE_LENGTH = 6;

/** The emailed code, a box per digit. Submits with its form as `code` */
export function CodeInput({
  id,
  invalid,
  autoSubmit,
  readOnly,
}: {
  id: string;
  invalid?: boolean;
  /** Submits the form once the last digit is in */
  autoSubmit?: boolean;
  /** While the form submits, so a paste can't submit it again. Unlike `disabled`, keeps the focus */
  readOnly?: boolean;
}) {
  const isMobile = useIsMobile();

  return (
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
            aria-invalid={invalid || undefined}
            // It appears once a code is sent, so typing it can start right away. On mobile the keyboard waits for a tap
            autoFocus={index === 0 && !isMobile}
          />
        ))}
      </InputOTPGroup>
    </InputOTP>
  );
}
