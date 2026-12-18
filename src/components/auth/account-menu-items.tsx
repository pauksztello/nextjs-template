"use client";

import { ArrowRight01Icon, Logout03Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { useSignInHref } from "@/components/auth/use-sign-in-href";
import { Icon } from "@/components/icon";
import { openSettings } from "@/components/settings/settings-dialog";
import {
  DropdownMenuItem,
  DropdownMenuLinkItem,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { Link } from "@/i18n/navigation";
import { signOut } from "@/server/auth/actions";

const rowClassName = "gap-2.5 py-1.5";

/** An avatar, a title with an optional line under it, and an arrow: the first row of the menu */
function AccountRow({
  account,
  title,
  description,
}: {
  account?: Account;
  title: string;
  description?: string;
}) {
  return (
    <>
      <AccountAvatar account={account} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium">{title}</span>
        {description && (
          <span className="truncate text-xs text-muted-foreground">
            {description}
          </span>
        )}
      </span>
      <Icon icon={ArrowRight01Icon} className="text-muted-foreground" />
    </>
  );
}

/** The signed-in account, opening its settings. Without a name, the email takes its place */
export function AccountMenuItem({ account }: { account: Account }) {
  return (
    <DropdownMenuItem
      onClick={() => openSettings("account")}
      className={rowClassName}
    >
      <AccountRow
        account={account}
        title={account.name || account.email}
        description={account.name ? account.email : undefined}
      />
    </DropdownMenuItem>
  );
}

/** Opens sign-in, which comes back to this page afterwards */
export function SignInMenuItem() {
  const t = useTranslations("AccountMenu");
  const signInHref = useSignInHref();

  return (
    <DropdownMenuLinkItem
      // The menu stays on screen across client-side navigation
      closeOnClick
      render={<Link href={signInHref} />}
      className={rowClassName}
    >
      <AccountRow title={t("signIn")} description={t("signInDescription")} />
    </DropdownMenuLinkItem>
  );
}

/** Signs out, after which Next renders the page again, signed out. A dropped connection leaves the page and says so */
export function SignOutMenuItem() {
  const t = useTranslations("AccountMenu");

  const signOutOrSayWhy = () =>
    signOut().catch(() =>
      toast.add({ title: t("signOutFailed"), type: "error" }),
    );

  return (
    <DropdownMenuItem onClick={signOutOrSayWhy}>
      <Icon icon={Logout03Icon} />
      {t("signOut")}
    </DropdownMenuItem>
  );
}
