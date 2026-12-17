import { getTranslations } from "next-intl/server";
import { AccountAvatar } from "@/components/auth/account-avatar";
import {
  AccountMenuItem,
  SignInMenuItem,
  SignOutMenuItem,
} from "@/components/auth/account-menu-items";
import { SettingsMenuItem } from "@/components/settings/settings-menu-item";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getCurrentUser } from "@/server/auth/current-user";

/**
 * An avatar opening a menu. Signed in: the account, settings and sign-out. Signed out: sign-in and settings.
 * Reads the request, so render it inside `<Suspense fallback={<AccountAvatar />}>`
 */
export async function AccountMenu() {
  const [t, user] = await Promise.all([
    getTranslations("AccountMenu"),
    getCurrentUser(),
  ]);
  // Only these fields reach the browser
  const account = user && {
    name: user.name,
    email: user.email,
    image: user.image,
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("label")}
        className="flex rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <AccountAvatar account={account} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-64">
        {account ? <AccountMenuItem account={account} /> : <SignInMenuItem />}
        <DropdownMenuSeparator />
        <SettingsMenuItem />
        {account && (
          <>
            <DropdownMenuSeparator />
            <SignOutMenuItem />
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
