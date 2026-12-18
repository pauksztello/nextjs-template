"use client";

import { Logout03Icon, MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { useLocale, useTranslations } from "next-intl";
import { useState, useSyncExternalStore, useTransition } from "react";
import { Icon } from "@/components/icon";
import { SignOutConfirmDialog } from "@/components/settings/sign-out-confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { TableCell, TableRow } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { endSession, signOut } from "@/server/auth/actions";
import type { ListedSession } from "@/server/auth/sessions";

const subscribe = () => () => {};

/** `false` on the server and while hydrating, then `true`: days need the browser's time zone, which the server doesn't know */
const useInBrowser = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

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

/** One session's row: its device, where it signed in from, when, and the day it was last active. Any can be signed out, this one included */
export function SessionRow({ session }: { session: ListedSession }) {
  const t = useTranslations("SessionsSettings");
  const locale = useLocale();
  const inBrowser = useInBrowser();
  const [isPending, startTransition] = useTransition();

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

  // Another session signs out at once; this one asks first, then signs out like the account menu
  const signOutSession = () => {
    if (session.current) return setConfirmOpen(true);
    startTransition(async () => {
      const { ok } = await endSession(session.id).catch(() => ({ ok: false }));
      toast.add(
        ok
          ? { title: t("signedOut", { device }), type: "success" }
          : { title: t("signOutFailed"), type: "error" },
      );
    });
  };

  return (
    <TableRow className="group/row">
      <TableCell>
        <div className="flex items-center gap-2">
          {device}
          {session.current && <Badge variant="neutral">{t("current")}</Badge>}
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground">{location}</TableCell>
      {/* Empty until hydrated: the server doesn't know the browser's time zone */}
      <TableCell className="text-muted-foreground">
        {inBrowser && momentOf(session.signedIn, locale)}
      </TableCell>
      <TableCell className="text-muted-foreground">
        {inBrowser && dayOf(session.lastActive, locale)}
      </TableCell>
      <TableCell className="py-1">
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t("options", { device })}
            disabled={isPending}
            // With a mouse, shown on the row's hover or focus, or while signing out; always shown on touch
            className="pointer-fine:opacity-0 pointer-fine:group-hover/row:opacity-100 pointer-fine:focus-visible:opacity-100 pointer-fine:data-popup-open:opacity-100 pointer-fine:disabled:opacity-100"
            render={<Button variant="ghost" size="icon" />}
          >
            {isPending ? <Spinner /> : <Icon icon={MoreHorizontalIcon} />}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-40">
            <DropdownMenuItem variant="destructive" onClick={signOutSession}>
              <Icon icon={Logout03Icon} />
              {t("signOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {session.current && (
          <SignOutConfirmDialog
            title={t("signOutCurrentTitle")}
            description={t("signOutCurrentDescription")}
            onConfirm={signOut}
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
          />
        )}
      </TableCell>
    </TableRow>
  );
}
