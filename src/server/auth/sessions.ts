import { auth } from "@/server/auth";
import {
  type SessionDevice,
  sessionDevice,
} from "@/server/auth/session-device";
import type { SessionLocation } from "@/server/auth/session-location";

/**
 * A session as the Account tab lists it. Never its token, which signs in as it: the browser names a session by `id`.
 * `lastActive` moves only when the session is refreshed, about once a day, so it's good to the day
 */
export type ListedSession = SessionDevice &
  SessionLocation & {
    id: string;
    current: boolean;
    signedIn: Date;
    lastActive: Date;
  };

/**
 * The signed-in session and all of its user's, or `null` when signed out. Read from the adapter: Better Auth's
 * `listSessions` endpoint answers only sessions signed in within the last day (`freshAge`), which most aren't
 */
async function userSessions(requestHeaders: Headers) {
  const current = await auth.api.getSession({ headers: requestHeaders });
  if (!current) return null;
  const { internalAdapter } = await auth.$context;
  // The adapter's type leaves out our additional fields, which the inferred one has
  const sessions: (typeof auth.$Infer.Session.session)[] =
    await internalAdapter.listSessions(current.user.id);
  return { current: current.session, sessions };
}

/** The signed-in user's sessions, most recently active first, or `null` when signed out */
export async function listSessions(
  requestHeaders: Headers,
): Promise<ListedSession[] | null> {
  const found = await userSessions(requestHeaders);
  if (!found) return null;

  return found.sessions
    .map((session) => ({
      id: session.id,
      current: session.id === found.current.id,
      ...sessionDevice(session.userAgent),
      city: session.city ?? null,
      country: session.country ?? null,
      signedIn: new Date(session.createdAt),
      lastActive: new Date(session.updatedAt),
    }))
    .sort((a, b) => b.lastActive.getTime() - a.lastActive.getTime());
}

/**
 * Signs out the signed-in user's session with this ID, on whatever device it is. Done too when it has ended already,
 * from its own device or another tab. Not the current one, which signs out like the account menu: `false`
 */
export async function signOutSession(requestHeaders: Headers, id: string) {
  const found = await userSessions(requestHeaders);
  if (!found || id === found.current.id) return false;
  const session = found.sessions.find((session) => session.id === id);
  if (!session) return true;

  await auth.api.revokeSession({
    body: { token: session.token },
    headers: requestHeaders,
  });
  return true;
}

/** Signs out every session of the signed-in user but this one */
export async function signOutOtherSessions(requestHeaders: Headers) {
  await auth.api.revokeOtherSessions({ headers: requestHeaders });
}
