import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import { cn } from "cn";

/** The parts of a large window, with the list of them as a sidebar */
function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      orientation="vertical"
      className={cn("flex", className)}
      {...props}
    />
  );
}

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn("flex w-full flex-col gap-0.5", className)}
      {...props}
    />
  );
}

/** A row as tall as the ones in the window beside it */
function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "flex min-h-(--row) items-center gap-3 rounded-lg px-2 text-base outline-none transition-colors hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring data-active:bg-foreground/8",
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
      className={cn(
        "min-w-0 flex-1 outline-none data-ending-style:hidden",
        className,
      )}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
