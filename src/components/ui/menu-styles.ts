/** The look every floating list shares: dropdown menus and selects. docs/style-guide.md */

export const menuPopupClassName =
  "max-h-(--available-height) min-w-48 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-2xl bg-popover p-1.5 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none transition-[scale,opacity] duration-200 ease-apple data-starting-style:scale-90 data-starting-style:opacity-0 data-ending-style:scale-95 data-ending-style:opacity-0 data-instant:transition-none";

/** 12px corners in the popup's 18px ones, 6px in, so they run in parallel */
export const menuItemClassName =
  "relative flex min-h-(--control) cursor-default items-center gap-2.5 rounded-lg px-2.5 py-1 text-base outline-hidden select-none data-highlighted:bg-foreground/8 data-disabled:pointer-events-none data-disabled:opacity-50 data-inset:pl-10 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5";

/** Room at the end for the check mark of a chosen item, and its place there */
export const menuCheckableClassName = "pr-10";
export const menuCheckClassName =
  "pointer-events-none absolute right-2.5 flex items-center justify-center";

export const menuLabelClassName =
  "px-2.5 py-1.5 text-xs font-medium text-muted-foreground data-inset:pl-10";

/** Inset by default: AGENTS.md, The app's look */
export const menuSeparatorClassName =
  "my-1.5 h-px bg-border data-[variant=flush]:-mx-1.5 data-[variant=inset]:mx-2.5";
