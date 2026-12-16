import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("PrivacyPolicyPage");

  return { title: t("title") };
}

/** The privacy policy. Empty until its text is written */
export default function PrivacyPolicyPage() {
  const t = useTranslations("PrivacyPolicyPage");

  return (
    <main>
      <h1>{t("title")}</h1>
    </main>
  );
}
