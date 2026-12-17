import { toAccount } from "@/components/auth/account-avatar";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { SignedOutSettings } from "@/components/settings/signed-out-settings";
import { getCurrentUser } from "@/server/auth/current-user";

/** The Account tab: the profile, or a way to sign in. Reads the request, so render it inside `<Suspense>` */
export async function AccountSettings() {
  const user = await getCurrentUser();
  if (!user) return <SignedOutSettings />;

  return (
    <ProfileSettings
      account={toAccount(user)}
      lastName={user.lastName ?? ""}
      handle={user.username ?? ""}
    />
  );
}
