"use client";

import { Key01Icon, Mail01Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { ListButtonRow, ListGroup, ListRow } from "@/components/list-group";
import { GoogleSignInMethod } from "@/components/settings/google-sign-in-method";
import { SettingsScreen } from "@/components/settings/settings-screen";

/**
 * The sign-in methods: an email code, which every account has, and Google, to connect or disconnect.
 * Without `google`, the server has no Google sign-in, and it shows only the email code
 */
export function SignInMethodsSettings({
  email,
  google,
}: {
  email: string;
  /** Whether Google is connected, or `undefined` where there's no Google sign-in */
  google?: boolean;
}) {
  const t = useTranslations("SignInMethodsSettings");

  return (
    <SettingsScreen
      title={t("title")}
      place="sign-in-methods"
      trigger={
        <ListButtonRow
          icon={Key01Icon}
          tile="bg-zinc-500"
          label={t("title")}
          chevron
        />
      }
    >
      <div className="flex flex-col gap-7">
        <ListGroup footer={t("emailCodeDescription")}>
          <ListRow
            icon={Mail01Icon}
            tile="bg-blue-600"
            label={t("emailCode")}
            value={t("alwaysOn")}
          />
        </ListGroup>
        {google !== undefined && (
          <GoogleSignInMethod connected={google} email={email} />
        )}
      </div>
    </SettingsScreen>
  );
}
