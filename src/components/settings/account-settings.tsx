import { io } from "next/cache";
import { toAccount } from "@/components/auth/account-avatar";
import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { AccountSections } from "@/components/settings/account-sections";
import { DeleteAccountSettings } from "@/components/settings/delete-account-settings";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { SessionsSettings } from "@/components/settings/sessions-settings";
import { SignInMethodsSettings } from "@/components/settings/sign-in-methods-settings";
import { SignedOutSettings } from "@/components/settings/signed-out-settings";
import { googleSignInEnabled } from "@/server/auth";
import { getCurrentUser } from "@/server/auth/current-user";
import { hasGoogleSignIn } from "@/server/auth/sign-in-methods";

/** The Account tab: the profile, sign-in methods, sessions and deleting the account, or a way to sign in. Reads the request, so render it inside `<Suspense>` */
export async function AccountSettings() {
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
  // Undefined without Google sign-in on this server
  const google = googleSignInEnabled
    ? await hasGoogleSignIn(user.id)
    : undefined;

  return (
    <AccountSections
      profile={
        <ProfileSettings
          account={toAccount(user)}
          lastName={user.lastName ?? ""}
          handle={user.username ?? ""}
          google={google ?? false}
        />
      }
      signInMethods={
        <SignInMethodsSettings email={user.email} google={google} />
      }
      sessions={<SessionsSettings />}
      deleteAccount={<DeleteAccountSettings email={user.email} />}
    />
  );
}
