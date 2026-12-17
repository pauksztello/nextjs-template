import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Text } from "react-email";
import { sendEmail } from "@/server/email";
import { EmailLayout } from "@/server/email/email-layout";

/** `maria@example.com` as `m•••@example.com`: enough for its owner to recognise, not enough to hand it out */
function maskEmail(email: string) {
  const at = email.lastIndexOf("@");
  return `${email.slice(0, 1)}•••${email.slice(at)}`;
}

type Props = {
  /** The old address */
  to: string;
  newEmail: string;
  locale: Locale;
};

/** Tells the old address that the account's email address changed, and to which, partly hidden */
export const sendEmailChangedEmail = async ({
  to,
  newEmail,
  locale,
}: Props) => {
  // No emails from development: the notice is in the terminal running `bun dev`
  if (process.env.NODE_ENV === "development") {
    console.log(`Email changed notice for ${to}: now ${newEmail}`);
    return;
  }

  const t = await getTranslations({ locale, namespace: "EmailChangedEmail" });
  const title = t("title", { host: process.env.NEXT_PUBLIC_HOST });
  const description = t("description", { email: maskEmail(newEmail) });

  await sendEmail({
    to,
    subject: title,
    react: (
      <EmailLayout locale={locale} title={title} description={description}>
        <Text className="text-sm text-zinc-500">{t("notYou")}</Text>
      </EmailLayout>
    ),
  });
};
