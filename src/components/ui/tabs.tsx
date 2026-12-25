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

/** Of a row in the sidebar as tall as the ones in the window beside it: a tab, or a button next to the tabs */
const sidebarRowClassName =
  "flex min-h-(--row) w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-base outline-none transition-colors hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring active:bg-foreground/8";

function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn("flex w-full flex-col gap-3", className)}
      {...props}
    />
  );
}

/** Tabs that belong together, with a gap to the next group */
function TabsGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="tabs-group"
      className={cn("flex flex-col gap-0.5", className)}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: TabsPrimitive.Tab.Props) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        sidebarRowClassName,
        "data-active:bg-foreground/8",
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

export {
  sidebarRowClassName,
  Tabs,
  TabsContent,
  TabsGroup,
  TabsList,
  TabsTrigger,
};
