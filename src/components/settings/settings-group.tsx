"use client";

import {
  ArrowRight01Icon,
  CancelCircleIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { type ReactNode, useRef } from "react";
import { Icon } from "@/components/icon";
import { Spinner } from "@/components/ui/spinner";

/** Rows in a rounded card, with a title above and small text below: how settings look on mobile, after the iPhone's. Rules for rows: docs/mobile-style-guide.md */
export function SettingsGroup({
  header,
  footer,
  children,
  ...props
}: Omit<React.ComponentProps<"section">, "className"> & {
  header?: string;
  footer?: ReactNode;
}) {
  return (
    <section {...props}>
      {header && (
        <h3 className="px-(--inset) pb-1.5 font-semibold text-[1.0625rem] text-muted-foreground">
          {header}
        </h3>
      )}
      {/* The line under each row but the last */}
      <div className="overflow-hidden rounded-[26px] bg-popover [corner-shape:round] [&>*:last-child_[data-line]]:border-b-0">
        {children}
      </div>
      {footer && (
        <div className="flex flex-col gap-1 px-(--inset) pt-[7px] text-[0.8125rem] text-muted-foreground leading-snug **:data-[slot=field-error]:px-0! **:data-[slot=field-error]:text-[0.8125rem] [&_a]:underline [&_a]:underline-offset-4">
          {footer}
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
  "flex w-full items-center gap-3 pl-(--inset) text-left text-[1.0625rem] leading-snug";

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
      {icon ? (
        <span
          className={cn(
            "flex size-7.5 shrink-0 items-center justify-center rounded-lg text-white",
            tile,
          )}
        >
          <Icon icon={icon} className="size-5" />
        </span>
      ) : (
        media
      )}
      <span
        data-line
        className="mr-(--inset) flex min-h-13 min-w-0 flex-1 items-center gap-3 border-b py-1.5"
      >
        {label && (
          <span className={detail ? "min-w-0 flex-1" : "shrink-0"}>
            {label}
            {detail && (
              <span className="block text-[0.9375rem] text-muted-foreground">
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
export function SettingsRow({
  destructive,
  children,
  ...content
}: RowProps & { children?: ReactNode }) {
  return (
    <div className={cn(rowClassName, destructive && "text-destructive")}>
      <RowContent {...content}>{children}</RowContent>
    </div>
  );
}

/** A row to tap: with `chevron` it opens a screen, with `checked` it's a choice in a list, and otherwise it does something */
export function SettingsButtonRow({
  icon,
  tile,
  media,
  label,
  detail,
  value,
  destructive,
  chevron,
  checked,
  pending,
  ...props
}: Omit<React.ComponentProps<"button">, "className" | "children" | "value"> &
  RowProps & {
    chevron?: boolean;
    checked?: boolean;
    /** Shows a spinner. Set `disabled` too, to stop another tap */
    pending?: boolean;
  }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        rowClassName,
        "outline-none active:bg-accent focus-visible:bg-accent",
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
export function SettingsInputRow({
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
  const t = useTranslations("SettingsGroup");
  const input = useRef<HTMLInputElement>(null);

  return (
    <SettingsRow
      label={
        label && (
          <label htmlFor={id} className="block min-w-24">
            {label}
          </label>
        )
      }
    >
      <span className="group/input flex min-w-0 flex-1 items-center">
        {prefix && <span className="text-muted-foreground">{prefix}</span>}
        <input
          ref={input}
          id={id}
          aria-label={label ? undefined : placeholder}
          placeholder={placeholder}
          enterKeyHint="done"
          className="peer h-10 min-w-0 flex-1 text-ellipsis bg-transparent outline-none placeholder:text-muted-foreground/70"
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
    </SettingsRow>
  );
}
