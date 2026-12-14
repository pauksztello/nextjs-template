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

type Props = { to: string; code: string; locale: Locale };

export const sendSignInCodeEmail = async ({ to, code, locale }: Props) => {
  const t = await getTranslations({ locale, namespace: "SignInCodeEmail" });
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
