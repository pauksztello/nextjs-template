"use client";

import { useHydrated } from "@wrksz/themes/client";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { ListButtonRow, ListGroup, ListRow } from "@/components/list-group";
import { useRefresh } from "@/components/refresh-provider";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import {
  SignOutDeviceRow,
  SignOutRow,
} from "@/components/settings/sign-out-rows";
import type { ListedSession } from "@/server/auth/sessions";

/** The year, only when it isn't this one */
const yearUnlessThis = (date: Date, now: Date) =>
  date.getFullYear() === now.getFullYear() ? undefined : "numeric";

/** The day `date` falls on in the browser's time zone, capitalized for a row: "Today", "Yesterday", then "Dec 15" */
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

/** One session: its device, where it signed in from and the day it was last active. Opens the rest, with a way to sign it out, this one included */
export function DeviceRow({ session }: { session: ListedSession }) {
  const t = useTranslations("SessionsSettings");
  const locale = useLocale();
  const refresh = useRefresh();
  // `false` on the server and while hydrating: days need the browser's time zone, which the server doesn't know
  const inBrowser = useHydrated();
  const [open, setOpen] = useState(false);
  const [signedOut, setSignedOut] = useState(false);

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
  const lastActive = inBrowser && dayOf(session.lastActive, locale);

  return (
    <ResponsiveDialog
      title={device}
      open={open}
      onOpenChange={setOpen}
      // Only now, so the window closes before its row goes from the list
      onOpenChangeComplete={(open) => !open && signedOut && refresh()}
      trigger={
        <ListButtonRow
          label={device}
          detail={location}
          value={session.current ? t("current") : lastActive}
          chevron
        />
      }
    >
      <ListGroup>
        <ListRow label={t("details.location")} value={location} />
        <ListRow
          label={t("details.signedIn")}
          value={inBrowser && momentOf(session.signedIn, locale)}
        />
        <ListRow label={t("details.lastActive")} value={lastActive} />
      </ListGroup>
      <ListGroup>
        {session.current ? (
          <SignOutRow />
        ) : (
          <SignOutDeviceRow
            sessionId={session.id}
            device={device}
            onSignedOut={() => {
              setSignedOut(true);
              setOpen(false);
            }}
          />
        )}
      </ListGroup>
    </ResponsiveDialog>
  );
}
