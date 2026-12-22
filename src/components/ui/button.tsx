import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

import { Spinner } from "@/components/ui/spinner";

/** Capsules without borders, which dim while pressed: docs/style-guide.md */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[background-color,opacity] outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:opacity-70 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5",
  {
    variants: {
      variant: {
        // The one main action
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        // Grey, for the rest. A tint of the text, so it shows on any surface
        secondary: "bg-foreground/8 text-foreground hover:bg-foreground/12",
        // White, for a button straight on the grey of a window, like the groups there
        raised: "bg-popover text-popover-foreground hover:bg-accent",
        // Only text, until the mouse is on it
        ghost: "text-foreground hover:bg-foreground/8",
        destructive:
          "bg-destructive/8 text-destructive hover:bg-destructive/12 dark:bg-destructive/12 dark:hover:bg-destructive/16",
      },
      // Less padding before an icon, which has empty space around it
      size: {
        default: "h-(--control) px-4 text-sm has-[>svg:first-child]:pl-3.5",
        // The area to tap is 44 tall, the smallest Apple allows
        sm: "relative h-8 px-3.5 text-sm has-[>svg:first-child]:pl-3 after:absolute after:-inset-y-1.5 after:inset-x-0",
        // A window's main button, and an alert's
        lg: "h-(--control-lg) px-5 text-base has-[>svg:first-child]:pl-4.5",
        icon: "size-(--control) [&_svg:not([class*='size-'])]:size-5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  pending = false,
  disabled,
  children,
  ...props
}: ButtonPrimitive.Props &
  VariantProps<typeof buttonVariants> & {
    /** What it started is still running: a spinner before its text, and no second press */
    pending?: boolean;
  }) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      disabled={disabled || pending}
      {...props}
    >
      {pending && <Spinner />}
      {children}
    </ButtonPrimitive>
  );
}

export { Button, buttonVariants };
