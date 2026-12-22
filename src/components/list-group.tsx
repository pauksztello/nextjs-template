"use client";

import {
  ArrowRight01Icon,
  CancelCircleIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { type PropsWithChildren, type ReactNode, useId, useRef } from "react";
import { Icon } from "@/components/icon";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";

/**
 * Rows in a rounded card, with a title above and small text below, after Apple's settings. What lists and forms are made
 * of all over the app. It goes on grey: a window, or a page with `bg-grouped`. Rules: docs/style-guide.md
 */
export function ListGroup({
  header,
  footer,
  error,
  children,
}: PropsWithChildren<{
  header?: string;
  footer?: ReactNode;
  /** What went wrong, in red in place of the footer */
  error?: string;
}>) {
  return (
    <section>
      {header && (
        <h3 className="px-(--inset) pb-1.5 font-semibold text-base text-muted-foreground">
          {header}
        </h3>
      )}
      {/* The first and last rows have its corners, and the last one no line under it */}
      <div className="rounded-(--radius-group) bg-popover *:first:rounded-t-[inherit] *:last:rounded-b-[inherit] [&>*:last-child_[data-line]]:border-b-0">
        {children}
      </div>
      {(error || footer) && (
        <div className="flex flex-col gap-1 px-(--inset) pt-2 text-muted-foreground text-xs">
          {error ? (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          ) : (
            footer
          )}
        </div>
      )}
    </section>
  );
}

type RowProps = {
  icon?: React.ComponentProps<typeof Icon>["icon"];
  /** The class with the icon's background color */
  tile?: string;
  /** In place of `icon`, e.g. an avatar or a logo */
  media?: ReactNode;
  label?: ReactNode;
  /** A line under the label */
  detail?: ReactNode;
  /** On the right, muted */
  value?: ReactNode;
  destructive?: boolean;
};

const rowClassName =
  "flex w-full items-center gap-3 pl-(--inset) text-left text-base";

/** A white icon on a color, for what opens a place in the app. `tile` is the class with its color */
export function IconTile({
  icon,
  tile,
}: {
  icon: React.ComponentProps<typeof Icon>["icon"];
  tile?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-7.5 shrink-0 items-center justify-center rounded-md text-white",
        tile,
      )}
    >
      <Icon icon={icon} className="size-5" />
    </span>
  );
}

/** What every row has: its icon, its label and the line under them, which starts where the label does */
function RowContent({
  icon,
  tile,
  media,
  label,
  detail,
  value,
  children,
}: Omit<RowProps, "destructive"> & { children?: ReactNode }) {
  return (
    <>
      {icon ? <IconTile icon={icon} tile={tile} /> : media}
      <span
        data-line
        className="mr-(--inset) flex min-h-(--row) min-w-0 flex-1 items-center gap-3 border-b py-1.5"
      >
        {label && (
          <span className={detail ? "min-w-0 flex-1" : "shrink-0"}>
            {label}
            {detail && (
              <span className="block text-muted-foreground text-sm">
                {detail}
              </span>
            )}
          </span>
        )}
        {value && (
          <span className="ml-auto min-w-0 truncate text-muted-foreground">
            {value}
          </span>
        )}
        {children}
      </span>
    </>
  );
}

/** A row that only shows something, or holds a control as its children */
export function ListRow({
  destructive,
  children,
  ...content
}: RowProps & { children?: ReactNode }) {
  return (
    <div
      className={cn(
        rowClassName,
        // A field has no border of its own, so on larger screens its row shows that you can type, and where you are
        "md:has-data-[slot=list-input]:hover:bg-foreground/4 md:has-[[data-slot=list-input]:focus]:ring-2 md:has-[[data-slot=list-input]:focus]:ring-ring md:has-[[data-slot=list-input]:focus]:ring-inset",
        destructive && "text-destructive",
      )}
    >
      <RowContent {...content}>{children}</RowContent>
    </div>
  );
}

/** A row with a switch, which its label turns on and off too */
export function ListSwitchRow({
  label,
  ...props
}: { label: string } & Pick<
  React.ComponentProps<typeof Switch>,
  "checked" | "onCheckedChange"
>) {
  const id = useId();

  return (
    <ListRow label={<label htmlFor={id}>{label}</label>}>
      <span className="ml-auto flex">
        <Switch
          id={id}
          // Base UI: a native button, as the label points at it by id
          nativeButton
          render={<button type="button" />}
          {...props}
        />
      </span>
    </ListRow>
  );
}

/** A row to tap: with `chevron` it opens a screen, with `checked` it's a choice in a list, and otherwise it does something */
export function ListButtonRow({
  icon,
  tile,
  media,
  label,
  detail,
  value,
  destructive,
  chevron,
  checked,
  pending = false,
  disabled,
  ...props
}: Omit<React.ComponentProps<"button">, "className" | "children" | "value"> &
  RowProps & {
    chevron?: boolean;
    checked?: boolean;
    /** What it started is still running: shows a spinner, and stops another tap */
    pending?: boolean;
  }) {
  return (
    <button
      type="button"
      disabled={disabled || pending}
      {...props}
      className={cn(
        rowClassName,
        "outline-none enabled:hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset enabled:active:bg-foreground/8",
        destructive && "text-destructive",
      )}
    >
      <RowContent {...{ icon, tile, media, label, detail, value }}>
        {pending && <Spinner className="ml-auto size-5" />}
        {checked && !pending && (
          <Icon icon={Tick02Icon} className="ml-auto size-5" />
        )}
        {chevron && (
          <Icon
            icon={ArrowRight01Icon}
            className={cn(
              "size-4.5 shrink-0 text-muted-foreground/60",
              !value && "ml-auto",
            )}
          />
        )}
      </RowContent>
    </button>
  );
}

/** Empties a field as typing would, so React's onChange runs too: it ignores a change made through its own `value` */
function clear(input: HTMLInputElement) {
  Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set?.call(input, "");
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.focus();
}

/**
 * A row with a text field after its label. `prefix` sits right before the text and `suffix` at the end.
 * Without `label`, for a screen's only field, `placeholder` says what goes in, and screen readers get it too.
 * While typing, a button at the end clears the text
 */
export function ListInputRow({
  id,
  label,
  prefix,
  suffix,
  placeholder,
  ...props
}: Omit<React.ComponentProps<"input">, "className" | "prefix"> & {
  label?: string;
  /** What goes in, or "Required" or "Optional" */
  placeholder: string;
  prefix?: ReactNode;
  suffix?: ReactNode;
}) {
  const t = useTranslations("ListGroup");
  const input = useRef<HTMLInputElement>(null);

  return (
    <ListRow
      label={
        label && (
          <label htmlFor={id} className="block min-w-24 md:min-w-40">
            {label}
          </label>
        )
      }
    >
      <span className="group/input flex min-w-0 flex-1 items-center">
        {prefix && <span className="text-muted-foreground">{prefix}</span>}
        <input
          ref={input}
          data-slot="list-input"
          id={id}
          aria-label={label ? undefined : placeholder}
          placeholder={placeholder}
          enterKeyHint="done"
          // Taller than its line, so a tap anywhere in the row reaches it
          className="peer -my-1.5 h-11 min-w-0 flex-1 text-ellipsis bg-transparent outline-none placeholder:text-muted-foreground"
          {...props}
        />
        <button
          type="button"
          aria-label={t("clear")}
          // Keeps the focus, and with it the keyboard, in the field
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => input.current && clear(input.current)}
          className="-my-2 -mr-3 hidden size-11 shrink-0 items-center justify-center text-muted-foreground group-focus-within/input:flex peer-placeholder-shown:hidden! peer-read-only:hidden!"
        >
          <Icon icon={CancelCircleIcon} className="size-5" />
        </button>
      </span>
      {suffix}
    </ListRow>
  );
}
