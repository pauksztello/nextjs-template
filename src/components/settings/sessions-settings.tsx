import { io } from "next/cache";
import { headers } from "next/headers";
import { DevicesScreen } from "@/components/settings/devices-screen";
import { listSessions } from "@/server/auth/sessions";

/** The Account tab's sessions: everywhere the account is signed in, each to sign out. Reads the request, so render it inside `<Suspense>` */
export async function SessionsSettings() {
  // Better Auth reads the clock to skip expired sessions, which Next allows only at request time, not in a prefetch.
  // DOCS: node_modules/next/dist/docs/messages/blocking-prerender-current-time.md
  await io();
  const sessions = await listSessions(await headers());
  if (!sessions) return null;

  return <DevicesScreen sessions={sessions} />;
}
