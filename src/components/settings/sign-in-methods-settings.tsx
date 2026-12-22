"use client";

import { Key01Icon, Mail01Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/icon";
import { MobileSheet } from "@/components/mobile-sheet";
import { GoogleSignInMethod } from "@/components/settings/google-sign-in-method";
import {
  SettingsButtonRow,
  SettingsGroup,
  SettingsRow,
} from "@/components/settings/settings-group";
import { useSettingsScreen } from "@/components/settings/settings-place";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * The Account tab's sign-in methods: an email code, which every account has, and Google, to connect or disconnect.
 * Without `google`, the server has no Google sign-in, and the section shows only the email code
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
  const screen = useSettingsScreen("sign-in-methods");

  if (useIsMobile()) {
    return (
      <MobileSheet
        title={t("title")}
        {...screen}
        trigger={
          <SettingsButtonRow
            icon={Key01Icon}
            tile="bg-zinc-500"
            label={t("title")}
            chevron
          />
        }
      >
        <div className="flex flex-col gap-7">
          <SettingsGroup footer={t("emailCodeDescription")}>
            <SettingsRow
              media={<Icon icon={Mail01Icon} className="size-5" />}
              label={t("emailCode")}
              value={t("alwaysOn")}
            />
          </SettingsGroup>
          {google !== undefined && (
            <GoogleSignInMethod connected={google} email={email} />
          )}
        </div>
      </MobileSheet>
    );
  }

  return (
    <FieldSet variant="settings">
      <FieldLegend>{t("title")}</FieldLegend>
      <Field variant="settings">
        <FieldContent>
          <FieldTitle>{t("emailCode")}</FieldTitle>
          <FieldDescription>{t("emailCodeDescription")}</FieldDescription>
        </FieldContent>
        {/* Every account has it, so there's nothing to turn off */}
        <Button variant="outline" disabled>
          {t("alwaysOn")}
        </Button>
      </Field>
      {google !== undefined && (
        <>
          <FieldSeparator />
          <GoogleSignInMethod connected={google} email={email} />
        </>
      )}
    </FieldSet>
  );
}
