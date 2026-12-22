import { cn } from "cn";

/** A keyboard shortcut, next to what it does */
function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-md bg-foreground/8 px-1.5 font-sans text-xs text-muted-foreground select-none",
        className,
      )}
      {...props}
    />
  );
}

export { Kbd };
