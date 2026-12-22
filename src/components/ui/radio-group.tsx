import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { cva, type VariantProps } from "class-variance-authority";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { Icon } from "@/components/icon";

function RadioGroup<Value>({
  className,
  ...props
}: RadioGroupPrimitive.Props<Value>) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn("grid w-full gap-2", className)}
      {...props}
    />
  );
}

const radioGroupItemVariants = cva(
  "outline-none data-disabled:cursor-not-allowed data-disabled:opacity-50",
  {
    variants: {
      variant: {
        // A circle with a check mark, as in the iPhone's settings
        default:
          "relative flex size-6 shrink-0 items-center justify-center rounded-full border border-input after:absolute after:-inset-2.5 focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/40 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground",
        // A round picture to pick, e.g. a glyph: its children fill it. A ring marks the checked one, an outline the focused one
        tile: "aspect-square overflow-hidden rounded-full ring-offset-2 ring-offset-popover transition-shadow focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-offset-4 focus-visible:outline-ring/50 data-checked:ring-2 data-checked:ring-primary",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function RadioGroupItem<Value>({
  className,
  variant = "default",
  children,
  ...props
}: RadioPrimitive.Root.Props<Value> &
  VariantProps<typeof radioGroupItemVariants>) {
  return (
    <RadioPrimitive.Root
      data-slot="radio-group-item"
      data-variant={variant}
      className={cn(radioGroupItemVariants({ variant }), className)}
      {...props}
    >
      {variant === "tile" ? (
        children
      ) : (
        <RadioPrimitive.Indicator
          data-slot="radio-group-indicator"
          className="flex size-4 items-center justify-center"
        >
          <Icon icon={Tick02Icon} className="size-4" />
        </RadioPrimitive.Indicator>
      )}
    </RadioPrimitive.Root>
  );
}

export { RadioGroup, RadioGroupItem };
