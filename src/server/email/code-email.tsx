import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Tailwind,
  Text,
} from "react-email";
import { sendEmail } from "@/server/email";

/** What the code is for, each with its own text in the messages */
const namespaces = {
  "sign-in": "SignInCodeEmail",
  "delete-account": "DeleteAccountCodeEmail",
} as const;

/** What a code email is for */
export type CodeEmailPurpose = keyof typeof namespaces;

type Props = {
  to: string;
  code: string;
  locale: Locale;
  purpose: CodeEmailPurpose;
};

/** An email with a one-time code: a title, what it's for, the code, and what to do if you didn't ask */
export const sendCodeEmail = async ({ to, code, locale, purpose }: Props) => {
  // No emails from development: the code is in the terminal running `bun dev`
  if (process.env.NODE_ENV === "development") {
    console.log(`${purpose} code for ${to}: ${code}`);
    return;
  }

  const t = await getTranslations({ locale, namespace: namespaces[purpose] });
  const title = t("title", { host: process.env.NEXT_PUBLIC_HOST });

  await sendEmail({
    to,
    subject: title,
    react: (
      <Html lang={locale}>
        <Head />
        <Preview>{t("description")}</Preview>
        <Tailwind>
          <Body className="bg-white font-sans text-zinc-900">
            <Container className="px-4 py-8">
              <Heading className="text-2xl">{title}</Heading>
              <Text className="text-base">{t("description")}</Text>
              <Text className="font-bold font-mono text-3xl tracking-widest">
                {code}
              </Text>
              <Text className="text-sm text-zinc-500">{t("ignore")}</Text>
            </Container>
          </Body>
        </Tailwind>
      </Html>
    ),
  });
};
