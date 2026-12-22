import { ArrowRight01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { Spinner } from "@/components/ui/spinner";

/** Rows in a rounded card, with a title above and small text below: how settings look on mobile, after the iPhone's */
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
        <h3 className="px-4 pb-1.5 font-semibold text-[1.0625rem] text-muted-foreground">
          {header}
        </h3>
      )}
      {/* The line under each row but the last */}
      <div className="overflow-hidden rounded-[26px] bg-popover [corner-shape:round] [&>*:last-child_[data-line]]:border-b-0">
        {children}
      </div>
      {footer && (
        <div className="flex flex-col gap-1 px-4 pt-[7px] text-[0.8125rem] text-muted-foreground leading-snug [&_a]:underline [&_a]:underline-offset-4">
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
  label: ReactNode;
  /** A line under the label */
  detail?: ReactNode;
  /** On the right, muted */
  value?: ReactNode;
  destructive?: boolean;
};

const rowClassName = (hasMedia: boolean) =>
  cn(
    "flex w-full items-center gap-3 text-left text-[1.0625rem] leading-snug",
    hasMedia ? "pl-3.5" : "pl-4",
  );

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
        className="mr-4 flex min-h-13 min-w-0 flex-1 items-center gap-3 border-b py-1.5"
      >
        <span className={detail ? "min-w-0 flex-1" : "shrink-0"}>
          {label}
          {detail && (
            <span className="block text-[0.9375rem] text-muted-foreground">
              {detail}
            </span>
          )}
        </span>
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
    <div
      className={cn(
        rowClassName(!!(content.icon || content.media)),
        destructive && "text-destructive",
      )}
    >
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
        rowClassName(!!(icon || media)),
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

/** A row with a text field after its label. `prefix` sits right before the text and `suffix` at the end */
export function SettingsInputRow({
  id,
  label,
  prefix,
  suffix,
  ...props
}: Omit<React.ComponentProps<"input">, "className" | "prefix"> & {
  label: string;
  prefix?: ReactNode;
  suffix?: ReactNode;
}) {
  return (
    <SettingsRow
      label={
        <label htmlFor={id} className="block min-w-24">
          {label}
        </label>
      }
    >
      <span className="flex min-w-0 flex-1 items-center">
        {prefix && <span className="text-muted-foreground">{prefix}</span>}
        <input
          id={id}
          className="h-10 min-w-0 flex-1 bg-transparent outline-none"
          {...props}
        />
      </span>
      {suffix}
    </SettingsRow>
  );
}
