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
    <main className="mx-auto w-full max-w-3xl px-page py-8">
      <h1 className="font-semibold text-3xl tracking-tight">{t("title")}</h1>
    </main>
  );
}
