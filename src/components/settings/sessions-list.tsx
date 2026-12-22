"use client";

import { SmartPhone01Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { ListButtonRow, ListGroup } from "@/components/list-group";
import { SessionRow } from "@/components/settings/session-row";
import { SettingsScreen } from "@/components/settings/settings-screen";
import { SignOutOtherSessionsRow } from "@/components/settings/sign-out-other-sessions-row";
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

/** Where the account is signed in: a row for each that opens it, or on larger screens a table with room for everything */
export function SessionsList({ sessions }: { sessions: ListedSession[] }) {
  const t = useTranslations("SessionsSettings");
  const tDialog = useTranslations("SettingsDialog");
  const isMobile = useIsMobile();
  const rows = sessions.map((session) => (
    <SessionRow key={session.id} session={session} />
  ));

  return (
    <SettingsScreen
      place="devices"
      title={tDialog("devices")}
      trigger={
        <ListButtonRow
          icon={SmartPhone01Icon}
          tile="bg-green-600"
          label={tDialog("devices")}
          value={sessions.length}
          chevron
        />
      }
    >
      <div className="flex flex-col gap-7">
        <ListGroup header={t("title")}>
          {isMobile ? rows : <SessionsTable>{rows}</SessionsTable>}
        </ListGroup>
        {sessions.length > 1 && (
          <ListGroup>
            <SignOutOtherSessionsRow />
          </ListGroup>
        )}
      </div>
    </SettingsScreen>
  );
}

/** Its text lines up with the rows of other groups */
function SessionsTable({ children }: React.PropsWithChildren) {
  const t = useTranslations("SessionsSettings");

  return (
    <Table className="text-base [&_tr>*:first-child]:pl-(--inset) [&_tr>*:last-child]:pr-(--inset)">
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
      <TableBody>{children}</TableBody>
    </Table>
  );
}
