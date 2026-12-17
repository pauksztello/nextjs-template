import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { SignInForm } from "@/components/auth/sign-in-form";
import { googleSignInEnabled } from "@/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SignInPage");

  return { title: t("title"), robots: { index: false } };
}

// Opened from a link on this site, it shows in a modal instead: `@modal/(.)sign-in`
export default function SignInPage() {
  const t = useTranslations("SignInPage");

  return (
    <main>
      <h1>{t("title")}</h1>
      <SignInForm google={googleSignInEnabled} />
    </main>
  );
}
