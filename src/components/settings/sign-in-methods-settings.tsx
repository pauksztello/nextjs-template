import { useTranslations } from "next-intl";
import { GoogleSignInMethod } from "@/components/settings/google-sign-in-method";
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
