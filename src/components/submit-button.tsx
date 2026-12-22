"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** A window's main button, which submits its form. Its spinner shows only for that, not for the form's other actions, which `disabled` stops it for */
export function SubmitButton(
  props: Omit<React.ComponentProps<typeof Button>, "type" | "size" | "pending">,
) {
  const { pending } = useFormStatus();

  return <Button type="submit" size="lg" pending={pending} {...props} />;
}
