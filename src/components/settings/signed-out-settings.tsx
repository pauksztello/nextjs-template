"use client";

import { Login03Icon, UserIcon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { useSignInHref } from "@/components/auth/use-sign-in-href";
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
import { Link } from "@/i18n/navigation";

/** The Account tab when signed out: a message and a way to sign in, which comes back to this page */
export function SignedOutSettings() {
  const t = useTranslations("SignedOutSettings");
  const signInHref = useSignInHref();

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
        <Button nativeButton={false} render={<Link href={signInHref} />}>
          <Icon icon={Login03Icon} />
          {t("signIn")}
        </Button>
      </EmptyContent>
    </Empty>
  );
}
