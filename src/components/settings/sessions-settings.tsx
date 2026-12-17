import { io } from "next/cache";
import { headers } from "next/headers";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { SessionRow } from "@/components/settings/session-row";
import { SignOutOtherSessionsButton } from "@/components/settings/sign-out-other-sessions-button";
import { FieldSet } from "@/components/ui/field";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type ListedSession, listSessions } from "@/server/auth/sessions";

/** The Account tab's sessions: everywhere the account is signed in, each to sign out. Reads the request, so render it inside `<Suspense>` */
export async function SessionsSettings() {
  // Better Auth reads the clock to skip expired sessions, which Next allows only at request time, not in a prefetch.
  // DOCS: node_modules/next/dist/docs/messages/blocking-prerender-current-time.md
  await io();
  const sessions = await listSessions(await headers());
  if (!sessions) return null;

  return <SessionsTable sessions={sessions} />;
}

const columns = ["device", "location", "signedIn", "lastActive"] as const;

function SessionsTable({ sessions }: { sessions: ListedSession[] }) {
  const t = useTranslations("SessionsSettings");
  const titleId = useId();

  return (
    // Not a legend: the header holds a button, which would join the fieldset's name.
    // min-w-0: a fieldset is as wide as its content by default, so the table would widen it instead of scrolling
    <FieldSet variant="settings" aria-labelledby={titleId} className="min-w-0">
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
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
          <TableBody>
            {sessions.map((session) => (
              <SessionRow key={session.id} session={session} />
            ))}
          </TableBody>
        </Table>
      </div>
    </FieldSet>
  );
}
