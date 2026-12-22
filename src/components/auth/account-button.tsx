"use client";

import { useTranslations } from "next-intl";
import type { PropsWithChildren } from "react";
import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { openSettings } from "@/components/settings/settings-place";
import { useIsMobile } from "@/hooks/use-mobile";

export const avatarButtonClassName =
  "flex rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

/** On mobile, the avatar opens settings, which have all the menu does. On larger screens it's `children`, the menu */
export function AccountButton({
  account,
  children,
}: PropsWithChildren<{ account: Account | null }>) {
  const t = useTranslations("SettingsDialog");

  if (!useIsMobile()) return children;

  return (
    <button
      type="button"
      aria-label={t("title")}
      aria-haspopup="dialog"
      onClick={() => openSettings("account")}
      className={avatarButtonClassName}
    >
      <AccountAvatar account={account} />
    </button>
  );
}
