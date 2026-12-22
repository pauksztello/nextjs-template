"use client";

import { Logout03Icon, MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { useHydrated } from "@wrksz/themes/client";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { ListButtonRow, ListGroup, ListRow } from "@/components/list-group";
import { MobileSheet } from "@/components/mobile-sheet";
import { SignOutConfirmDialog } from "@/components/settings/sign-out-confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TableCell, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { useSuccessToast } from "@/hooks/use-success-toast";
import { endSession, signOut } from "@/server/auth/actions";
import type { ListedSession } from "@/server/auth/sessions";

/** The year, only when it isn't this one */
const yearUnlessThis = (date: Date, now: Date) =>
  date.getFullYear() === now.getFullYear() ? undefined : "numeric";

/** The day `date` falls on in the browser's time zone, capitalized for a cell: "Today", "Yesterday", then "Dec 15" */
function dayOf(date: Date, locale: string, now = new Date()) {
  const midnight = (day: Date) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const daysAgo = Math.round((midnight(now) - midnight(date)) / 86_400_000);
  if (daysAgo === 0 || daysAgo === 1) {
    const day = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(
      -daysAgo,
      "day",
    );
    return day.charAt(0).toLocaleUpperCase(locale) + day.slice(1);
  }

  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: yearUnlessThis(date, now),
  }).format(date);
}

/** The moment `date` was, in the browser's time zone: "Dec 17, 10:19 AM" */
function momentOf(date: Date, locale: string, now = new Date()) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: yearUnlessThis(date, now),
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/** One session's row: its device, where it signed in from, when, and the day it was last active. Any can be signed out, this one included. On mobile, a row that opens the rest */
export function SessionRow({ session }: { session: ListedSession }) {
  const t = useTranslations("SessionsSettings");
  const locale = useLocale();
  // `false` on the server and while hydrating: days need the browser's time zone, which the server doesn't know
  const inBrowser = useHydrated();

  const { browser, system } = session;
  const device =
    browser && system
      ? t("device", { browser, system })
      : (browser ?? system ?? t("unknownDevice"));
  const country =
    session.country &&
    new Intl.DisplayNames([locale], { type: "region" }).of(session.country);
  const location =
    [session.city, country].filter(Boolean).join(", ") || t("unknownLocation");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const successToast = useSuccessToast();

  const endThisSession = async () => {
    const { ok } = await endSession(session.id).catch(() => ({ ok: false }));
    if (ok) successToast(t("signedOut", { device }));
    else toast.add({ title: t("signOutFailed"), type: "error" });
  };
  const confirmation = session.current
    ? {
        title: t("signOutCurrentTitle"),
        description: t("signOutCurrentDescription"),
        onConfirm: signOut,
      }
    : {
        title: t("signOutDeviceTitle", { device }),
        onConfirm: endThisSession,
      };

  // Empty until hydrated: the server doesn't know the browser's time zone
  const signedIn = inBrowser && momentOf(session.signedIn, locale);
  const lastActive = inBrowser && dayOf(session.lastActive, locale);

  if (useIsMobile()) {
    return (
      <MobileSheet
        title={device}
        trigger={
          <ListButtonRow
            label={device}
            detail={location}
            value={session.current ? t("current") : lastActive}
            chevron
          />
        }
      >
        <div className="flex flex-col gap-7">
          <ListGroup>
            <ListRow label={t("columns.location")} value={location} />
            <ListRow label={t("columns.signedIn")} value={signedIn} />
            <ListRow label={t("columns.lastActive")} value={lastActive} />
          </ListGroup>
          <ListGroup>
            <SignOutConfirmDialog
              {...confirmation}
              trigger={<ListButtonRow label={t("signOut")} destructive />}
            />
          </ListGroup>
        </div>
      </MobileSheet>
    );
  }

  return (
    <TableRow className="group/row">
      <TableCell>
        <div className="flex items-center gap-2">
          {device}
          {session.current && <Badge variant="neutral">{t("current")}</Badge>}
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground">{location}</TableCell>
      <TableCell className="text-muted-foreground">{signedIn}</TableCell>
      <TableCell className="text-muted-foreground">{lastActive}</TableCell>
      <TableCell className="py-1">
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t("options", { device })}
            // With a mouse, shown on the row's hover or focus; always shown on touch
            className="pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:data-popup-open:opacity-100"
            render={<Button variant="ghost" size="icon" />}
          >
            <Icon icon={MoreHorizontalIcon} />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-40">
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setConfirmOpen(true)}
            >
              <Icon icon={Logout03Icon} />
              {t("signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <SignOutConfirmDialog
          {...confirmation}
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
        />
      </TableCell>
    </TableRow>
  );
}
