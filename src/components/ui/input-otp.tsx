"use client";

import { OTPField } from "@base-ui/react/otp-field";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import * as React from "react";

/** The field's length, for the slots' labels */
const InputOTPLength = React.createContext(0);

function InputOTP({ className, length, ...props }: OTPField.Root.Props) {
  return (
    <InputOTPLength.Provider value={length}>
      <OTPField.Root
        data-slot="input-otp"
        length={length}
        className={cn(
          "flex items-center gap-2 data-disabled:opacity-50",
          className,
        )}
        {...props}
      />
    </InputOTPLength.Provider>
  );
}

function InputOTPGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-otp-group"
      className={cn("flex items-center gap-2", className)}
      {...props}
    />
  );
}

/** One character. Base UI labels the first from the field's `<label>`, so the rest say which character they are */
function InputOTPSlot({
  index,
  className,
  ...props
}: OTPField.Input.Props & { index: number }) {
  const t = useTranslations("InputOTP");
  const length = React.useContext(InputOTPLength);

  return (
    <OTPField.Input
      data-slot="input-otp-slot"
      aria-label={
        index === 0 ? undefined : t("character", { index: index + 1, length })
      }
      className={cn(
        "size-10 rounded-lg border border-input bg-transparent p-0 text-center text-base transition-all outline-none focus:border-ring focus:ring-3 focus:ring-ring/50 disabled:cursor-not-allowed aria-invalid:border-destructive focus:aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:focus:aria-invalid:ring-destructive/40",
        className,
      )}
      {...props}
    />
  );
}

export { InputOTP, InputOTPGroup, InputOTPSlot };
