import { getTranslations } from "next-intl/server";
import { AccountAvatar, toAccount } from "@/components/auth/account-avatar";
import {
  AccountButton,
  avatarButtonClassName,
} from "@/components/auth/account-button";
import {
  AccountMenuItem,
  SignInMenuItem,
  SignOutMenuItem,
} from "@/components/auth/account-menu-items";
import { SignInDialog } from "@/components/auth/sign-in-dialog";
import { SettingsMenuItem } from "@/components/settings/settings-menu-item";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { googleSignInEnabled } from "@/server/auth";
import { getCurrentUser } from "@/server/auth/current-user";

/**
 * An avatar opening a menu, or settings on mobile. In the menu, signed in: the account, settings and sign-out. Signed out: sign-in, in a dialog, and settings.
 * Reads the request, so render it inside `<Suspense fallback={<AccountAvatar />}>`
 */
export async function AccountMenu() {
  const [t, user] = await Promise.all([
    getTranslations("AccountMenu"),
    getCurrentUser(),
  ]);
  const account = user && toAccount(user);

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("label")}
        className={avatarButtonClassName}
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

  return (
    <AccountButton account={account}>
      {account ? (
        menu
      ) : (
        <SignInDialog google={googleSignInEnabled}>{menu}</SignInDialog>
      )}
    </AccountButton>
  );
}
