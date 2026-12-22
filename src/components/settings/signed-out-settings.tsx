"use client";

import { useTranslations } from "next-intl";
import { AccountAvatar } from "@/components/auth/account-avatar";
import { useOpenSignIn } from "@/components/auth/sign-in-dialog";
import { ListButtonRow, ListGroup } from "@/components/list-group";
import { SiteSettings } from "@/components/settings/site-settings";
import { useIsMobile } from "@/hooks/use-mobile";

/** The account's settings when signed out: a row to sign in, and on mobile the site's own settings after it. Render it inside a SignInDialog */
export function SignedOutSettings() {
  const t = useTranslations("SignedOutSettings");
  const openSignIn = useOpenSignIn();
  const isMobile = useIsMobile();

  return (
    <div className="flex flex-col gap-7">
      <ListGroup footer={t("description")}>
        <ListButtonRow
          media={<AccountAvatar className="my-3.5 size-14" />}
          label={<span className="font-medium text-lg">{t("signIn")}</span>}
          chevron
          onClick={openSignIn}
        />
      </ListGroup>
      {isMobile && <SiteSettings />}
    </div>
  );
}
