import type { Locale } from "next-intl";
import type { ReactNode } from "react";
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

/** Our emails' frame: a title, a line that's also the inbox preview, then `children` */
export function EmailLayout({
  locale,
  title,
  description,
  children,
}: {
  locale: Locale;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Html lang={locale}>
      <Head />
      <Preview>{description}</Preview>
      <Tailwind>
        <Body className="bg-white font-sans text-zinc-900">
          <Container className="px-4 py-8">
            <Heading className="text-2xl">{title}</Heading>
            <Text className="text-base">{description}</Text>
            {children}
          </Container>
        </Body>
      </Tailwind>
    </Html>
  );
}
