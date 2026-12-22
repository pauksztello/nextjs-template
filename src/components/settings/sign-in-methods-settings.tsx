"use client";

import { Mail01Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { ListGroup, ListRow } from "@/components/list-group";
import { GoogleSignInMethod } from "@/components/settings/google-sign-in-method";
import { SettingsScreen } from "@/components/settings/settings-screen";
import { settingsTiles } from "@/components/settings/settings-tiles";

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
  const tDialog = useTranslations("SettingsDialog");

  return (
    <SettingsScreen
      place="sign-in-methods"
      title={tDialog("signInMethods")}
      {...settingsTiles.signInMethods}
    >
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
    </SettingsScreen>
  );
}
