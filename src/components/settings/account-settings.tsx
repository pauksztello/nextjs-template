import { toAccount } from "@/components/auth/account-avatar";
import { DeleteAccountSettings } from "@/components/settings/delete-account-settings";
import { ProfileSettings } from "@/components/settings/profile-settings";
import { SignedOutSettings } from "@/components/settings/signed-out-settings";
import { getCurrentUser } from "@/server/auth/current-user";

/** The Account tab: the profile and deleting the account, or a way to sign in. Reads the request, so render it inside `<Suspense>` */
export async function AccountSettings() {
  const user = await getCurrentUser();
  if (!user) return <SignedOutSettings />;

  return (
    <div className="flex flex-col gap-24">
      <ProfileSettings
        account={toAccount(user)}
        lastName={user.lastName ?? ""}
        handle={user.username ?? ""}
      />
      <DeleteAccountSettings email={user.email} />
    </div>
  );
}
