import { io } from "next/cache";
import { toAccount } from "@/components/auth/account-avatar";
import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { SessionsSettings } from "@/components/settings/sessions-settings";
import { SignedInSettings } from "@/components/settings/signed-in-settings";
import { SignedOutSettings } from "@/components/settings/signed-out-settings";
import { googleSignInEnabled } from "@/server/auth";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasGoogleSignIn } from "@/server/auth/sign-in-methods";

/** What's in the SettingsDialog, by whether the visitor is signed in. Reads the request, so render it inside `<Suspense>` */
export async function SettingsContent() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <SignInDialog google={googleSignInEnabled}>
        <SignedOutSettings />
      </SignInDialog>
    );
  }
  // A new database connection draws random bytes for its login, which Next allows only at request time, not in a prefetch.
  // DOCS: node_modules/next/dist/docs/messages/blocking-prerender-crypto.md
  await io();

  return (
    <SignedInSettings
      account={toAccount(user)}
      lastName={user.lastName ?? ""}
      handle={user.username ?? ""}
      google={googleSignInEnabled ? await hasGoogleSignIn(user.id) : undefined}
      sessions={<SessionsSettings />}
    />
  );
}
