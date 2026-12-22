"use client";

import { Login03Icon, UserIcon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { AccountAvatar } from "@/components/auth/account-avatar";
import { useOpenSignIn } from "@/components/auth/sign-in-dialog";
import { Icon } from "@/components/icon";
import {
  SettingsButtonRow,
  SettingsGroup,
} from "@/components/settings/settings-group";
import { SiteSettings } from "@/components/settings/site-settings";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { useIsMobile } from "@/hooks/use-mobile";

/** The Account tab when signed out: a message and a way to sign in. On mobile, a row to sign in and the site's settings. Render it inside a SignInDialog */
export function SignedOutSettings() {
  const t = useTranslations("SignedOutSettings");
  const openSignIn = useOpenSignIn();

  if (useIsMobile()) {
    return (
      <div className="flex flex-col gap-7">
        <SettingsGroup footer={t("description")}>
          <SettingsButtonRow
            media={<AccountAvatar className="my-3.5 size-14" />}
            label={<span className="font-medium text-lg">{t("signIn")}</span>}
            chevron
            onClick={openSignIn}
          />
        </SettingsGroup>
        <SiteSettings />
      </div>
    );
  }

  return (
    <Empty variant="large" className="min-h-[40vh]">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon icon={UserIcon} />
        </EmptyMedia>
        <EmptyTitle>{t("title")}</EmptyTitle>
        <EmptyDescription>{t("description")}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button onClick={openSignIn}>
          <Icon icon={Login03Icon} />
          {t("signIn")}
        </Button>
      </EmptyContent>
    </Empty>
  );
}
