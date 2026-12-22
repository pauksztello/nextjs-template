"use client";

import {
  ArrowRight01Icon,
  Logout03Icon,
  Settings01Icon,
} from "@hugeicons/core-free-icons";
import { useFormatForAria, useFormatForDisplay } from "@tanstack/react-hotkeys";
import { useTranslations } from "next-intl";
import { type PropsWithChildren, useState } from "react";
import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { useOpenSignIn } from "@/components/auth/sign-in-dialog";
import { Icon } from "@/components/icon";
import {
  openSettings,
  settingsHotkey,
  useSettingsPlace,
} from "@/components/settings/settings-place";
import { DropdownMenu, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { toast } from "@/components/ui/toast";
import { signOut } from "@/server/auth/actions";

const rowClassName = "py-2";

/** The menu's root, which closes when settings open: their shortcut works in the menu too. Reads the URL, so render it inside `<Suspense>` */
export function AccountMenuRoot({ children }: PropsWithChildren) {
  const [open, setOpen] = useState(false);
  const inSettings = useSettingsPlace() !== null;
  if (open && inSettings) setOpen(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      {children}
    </DropdownMenu>
  );
}

/** An avatar, a title with an optional line under it, and an arrow: the first row of the menu */
function MenuAccount({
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
      <MenuAccount
        account={account}
        title={account.name || account.email}
        description={account.name ? account.email : undefined}
      />
    </DropdownMenuItem>
  );
}

/** Opens sign-in. Render it inside a SignInDialog */
export function SignInMenuItem() {
  const t = useTranslations("AccountMenu");

  return (
    <DropdownMenuItem onClick={useOpenSignIn()} className={rowClassName}>
      <MenuAccount title={t("signIn")} description={t("signInDescription")} />
    </DropdownMenuItem>
  );
}

export function SettingsMenuItem() {
  const t = useTranslations("SettingsDialog");
  const formatForAria = useFormatForAria();
  const formatForDisplay = useFormatForDisplay();

  return (
    <DropdownMenuItem
      onClick={() => openSettings("account")}
      aria-keyshortcuts={formatForAria(settingsHotkey)}
    >
      <Icon icon={Settings01Icon} />
      {t("title")}
      {/* Hidden from screen readers, which read the attribute above */}
      <Kbd aria-hidden className="ml-auto">
        {formatForDisplay(settingsHotkey)}
      </Kbd>
    </DropdownMenuItem>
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
