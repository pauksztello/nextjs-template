"use client";

import { useTranslations } from "next-intl";
import { AccountSummary } from "@/components/auth/account-summary";
import { useOpenSignIn } from "@/components/auth/sign-in-dialog";
import { ListGroup } from "@/components/list-group";
import { AccountRow } from "@/components/settings/account-row";
import { SettingsWindow } from "@/components/settings/settings-window";
import { SiteSettings } from "@/components/settings/site-settings";
import { sidebarRowClassName } from "@/components/ui/tabs";
import { useIsMobile } from "@/hooks/use-mobile";

/** All settings when signed out: the site's own, after a row to sign in. Render it inside a SignInDialog */
export function SignedOutSettings() {
  const t = useTranslations("SignedOutSettings");
  const tMenu = useTranslations("AccountMenu");
  const openSignIn = useOpenSignIn();

  if (useIsMobile()) {
    return (
      <>
        <ListGroup footer={t("description")}>
          <AccountRow name={t("signIn")} onClick={openSignIn} />
        </ListGroup>
        <SiteSettings />
      </>
    );
  }

  return (
    <SettingsWindow
      signIn={
        <button
          type="button"
          aria-haspopup="dialog"
          onClick={openSignIn}
          className={sidebarRowClassName}
        >
          <AccountSummary
            title={t("signIn")}
            detail={tMenu("signInDescription")}
          />
        </button>
      }
    />
  );
}
