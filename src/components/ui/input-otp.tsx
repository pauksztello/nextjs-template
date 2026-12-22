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
          "flex w-full items-center gap-2 data-disabled:opacity-50",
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
      className={cn("flex w-full items-center gap-2", className)}
      {...props}
    />
  );
}

/** One character, in a white box for a window's grey. Base UI labels the first from the field's `<label>`, so the rest say which character they are */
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
        "h-(--control-lg) min-w-0 flex-1 rounded-lg bg-popover p-0 text-center text-xl outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed aria-invalid:ring-2 aria-invalid:ring-destructive/40",
        className,
      )}
      {...props}
    />
  );
}

export { InputOTP, InputOTPGroup, InputOTPSlot };
