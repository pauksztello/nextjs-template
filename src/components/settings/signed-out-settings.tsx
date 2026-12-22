"use client";

import { Login03Icon, UserIcon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { useOpenSignIn } from "@/components/auth/sign-in-dialog";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

/** The Account tab when signed out: a message and a way to sign in. Render it inside a SignInDialog */
export function SignedOutSettings() {
  const t = useTranslations("SignedOutSettings");
  const openSignIn = useOpenSignIn();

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
