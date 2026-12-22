import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import { cn } from "cn";

/** iOS 26's, 63 by 28 on mobile and 48 by 24 from `md` up. Everything inside is measured from the three variables */
function Switch({
  className,
  size = "default",
  ...props
}: SwitchPrimitive.Root.Props & {
  size?: "sm" | "default";
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-size={size}
      className={cn(
        "peer relative inline-flex h-(--h) w-(--w) shrink-0 items-center rounded-full p-0.5 transition-colors outline-none [--h:1.75rem] [--thumb:2.4375rem] [--w:3.9375rem] data-[size=sm]:[--h:1.125rem] data-[size=sm]:[--thumb:1.25rem] data-[size=sm]:[--w:2.25rem] md:data-[size=default]:[--h:1.5rem] md:data-[size=default]:[--thumb:1.75rem] md:data-[size=default]:[--w:3rem] after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:ring-2 focus-visible:ring-ring aria-invalid:ring-3 aria-invalid:ring-destructive/40 data-checked:bg-primary data-unchecked:bg-input data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block h-[calc(var(--h)-0.25rem)] w-(--thumb) rounded-full bg-background transition-transform data-checked:translate-x-[calc(var(--w)-var(--thumb)-0.25rem)] dark:data-checked:bg-primary-foreground dark:data-unchecked:bg-foreground"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
