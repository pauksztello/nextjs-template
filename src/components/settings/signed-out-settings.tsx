"use client";

import { useTranslations } from "next-intl";
import { useOpenSignIn } from "@/components/auth/sign-in-dialog";
import { ListGroup } from "@/components/list-group";
import { AccountRow } from "@/components/settings/account-row";
import { SiteSettings } from "@/components/settings/site-settings";
import { useIsMobile } from "@/hooks/use-mobile";

/** The account's settings when signed out: a row to sign in, and on mobile the site's own settings after it. Render it inside a SignInDialog */
export function SignedOutSettings() {
  const t = useTranslations("SignedOutSettings");
  const openSignIn = useOpenSignIn();
  const isMobile = useIsMobile();

  return (
    <>
      <ListGroup footer={t("description")}>
        <AccountRow name={t("signIn")} onClick={openSignIn} />
      </ListGroup>
      {isMobile && <SiteSettings />}
    </>
  );
}
