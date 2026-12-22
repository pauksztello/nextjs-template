"use client";

import { SmartPhone01Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { MobileSheet } from "@/components/mobile-sheet";
import { SessionRow } from "@/components/settings/session-row";
import {
  SettingsButtonRow,
  SettingsGroup,
} from "@/components/settings/settings-group";
import { useSettingsScreen } from "@/components/settings/settings-place";
import { SignOutOtherSessionsButton } from "@/components/settings/sign-out-other-sessions-button";
import { FieldSet } from "@/components/ui/field";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useIsMobile } from "@/hooks/use-mobile";
import type { ListedSession } from "@/server/auth/sessions";

const columns = ["device", "location", "signedIn", "lastActive"] as const;

/** The sessions in a table, or on mobile a row that opens a list of them */
export function SessionsList({ sessions }: { sessions: ListedSession[] }) {
  const t = useTranslations("SessionsSettings");
  const tDialog = useTranslations("SettingsDialog");
  const titleId = useId();
  const screen = useSettingsScreen("devices");
  const rows = sessions.map((session) => (
    <SessionRow key={session.id} session={session} />
  ));

  if (useIsMobile()) {
    return (
      <MobileSheet
        title={tDialog("devices")}
        {...screen}
        trigger={
          <SettingsButtonRow
            icon={SmartPhone01Icon}
            tile="bg-green-600"
            label={tDialog("devices")}
            value={sessions.length}
            chevron
          />
        }
      >
        <div className="flex flex-col gap-7">
          <SettingsGroup header={t("title")}>{rows}</SettingsGroup>
          {sessions.length > 1 && (
            <SettingsGroup>
              <SignOutOtherSessionsButton />
            </SettingsGroup>
          )}
        </div>
      </MobileSheet>
    );
  }

  return (
    // Not a legend: the header holds a button, which would join the fieldset's name.
    // min-w-0: a fieldset is as wide as its content by default, so the table would widen it instead of scrolling
    <FieldSet variant="settings" aria-labelledby={titleId} className="min-w-0">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 id={titleId} className="font-medium text-base">
          {t("title")}
        </h3>
        {sessions.length > 1 && <SignOutOtherSessionsButton />}
      </div>
      {/* Pulled out by the cells' padding, so the text lines up with the title and only the row highlight reaches past it */}
      <div className="-mx-2">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              {columns.map((column) => (
                <TableHead key={column} className="text-muted-foreground">
                  {t(`columns.${column}`)}
                </TableHead>
              ))}
              <TableHead className="w-0">
                <span className="sr-only">{t("columns.actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>{rows}</TableBody>
        </Table>
      </div>
    </FieldSet>
  );
}
