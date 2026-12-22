import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn(
        "group/tabs flex gap-4 data-horizontal:flex-col",
        className,
      )}
      {...props}
    />
  );
}

const tabsListVariants = cva("group/tabs-list inline-flex", {
  variants: {
    variant: {
      // Apple's segmented control: a white capsule on a grey one
      default: "h-(--control) w-fit rounded-full bg-foreground/8 p-0.5",
      // A window's sidebar: rows as tall as the ones beside it
      sidebar: "w-full flex-col gap-0.5",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

function TabsList({
  className,
  variant = "default",
  ...props
}: TabsPrimitive.List.Props & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "inline-flex items-center gap-3 whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
        "group-data-[variant=default]/tabs-list:h-full group-data-[variant=default]/tabs-list:justify-center group-data-[variant=default]/tabs-list:rounded-full group-data-[variant=default]/tabs-list:px-4 group-data-[variant=default]/tabs-list:text-sm group-data-[variant=default]/tabs-list:font-medium group-data-[variant=default]/tabs-list:data-active:bg-popover dark:group-data-[variant=default]/tabs-list:data-active:bg-foreground/15 group-data-[variant=default]/tabs-list:data-active:shadow-sm",
        "group-data-[variant=sidebar]/tabs-list:min-h-(--row) group-data-[variant=sidebar]/tabs-list:rounded-[0.875rem] group-data-[variant=sidebar]/tabs-list:px-2 group-data-[variant=sidebar]/tabs-list:text-base group-data-[variant=sidebar]/tabs-list:not-data-active:hover:bg-foreground/5 group-data-[variant=sidebar]/tabs-list:data-active:bg-foreground/10",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("min-w-0 flex-1 outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
