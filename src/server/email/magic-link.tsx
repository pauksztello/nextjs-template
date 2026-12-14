import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Tailwind,
  Text,
} from "react-email";
import { sendEmail } from "@/server/email";

type Props = { to: string; url: string; locale: Locale };

export const sendMagicLinkEmail = async ({ to, url, locale }: Props) => {
  const t = await getTranslations({ locale, namespace: "MagicLinkEmail" });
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
              <Button
                href={url}
                className="rounded-full bg-zinc-900 px-6 py-3 text-white"
              >
                {t("button")}
              </Button>
              <Text className="text-sm text-zinc-500">
                {t("fallback")} <Link href={url}>{url}</Link>
              </Text>
              <Text className="text-sm text-zinc-500">{t("ignore")}</Text>
            </Container>
          </Body>
        </Tailwind>
      </Html>
    ),
  });
};
