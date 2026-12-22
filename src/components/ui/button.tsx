import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

/** The app's own look, not shadcn's: docs/style-guide.md. Capsules without borders, which dim while pressed */
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-[background-color,opacity] outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:opacity-70 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4.5",
  {
    variants: {
      variant: {
        // The one main action
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        // Grey, for the rest. A tint of the text, so it shows on any surface
        secondary:
          "bg-foreground/8 text-foreground hover:bg-foreground/12 aria-expanded:bg-foreground/12",
        // White, for a button straight on the grey of a window, like the groups there
        raised:
          "bg-popover text-popover-foreground hover:bg-accent aria-expanded:bg-accent",
        // Only text, until the mouse is on it
        ghost:
          "text-foreground hover:bg-foreground/8 aria-expanded:bg-foreground/8",
        destructive:
          "bg-destructive/12 text-destructive hover:bg-destructive/18 focus-visible:ring-destructive/40 dark:bg-destructive/20 dark:hover:bg-destructive/30",
        link: "text-foreground underline underline-offset-4",
      },
      size: {
        default: "h-(--control) px-4 text-sm",
        // The area to tap is 44 tall, the smallest Apple allows
        sm: "relative h-8 gap-1.5 px-3.5 text-sm after:absolute after:-inset-y-1.5 after:inset-x-0",
        // A window's main button, and an alert's
        lg: "h-(--control-lg) px-5 text-base",
        icon: "size-(--control) [&_svg:not([class*='size-'])]:size-5",
        "icon-sm": "relative size-8 after:absolute after:-inset-1.5",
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
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
