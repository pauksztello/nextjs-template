"use client";

import { catchError } from "next/error";
import { useTranslations } from "next-intl";
import { AccountAvatar } from "@/components/auth/account-avatar";
import { ListButtonRow, ListGroup } from "@/components/list-group";

// The account needs Redis and the database, which most pages don't. With these around its parts, the page stays when they fail

/** The avatar alone, without its menu */
export const AccountMenuBoundary = catchError(() => <AccountAvatar />);

export const AccountSettingsBoundary = catchError((_props, { retry }) => {
  const t = useTranslations("ErrorPage");

  return (
    <ListGroup error={t("title")}>
      <ListButtonRow label={t("retry")} onClick={retry} />
    </ListGroup>
  );
});
