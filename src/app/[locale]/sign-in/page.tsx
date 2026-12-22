import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { SignInForm } from "@/components/auth/sign-in-form";
import { googleSignInEnabled } from "@/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("SignInPage");

  return { title: t("title"), robots: { index: false } };
}

// For direct links, and where Google sends a failed sign-in. On the site, sign-in opens in SignInDialog instead
export default function SignInPage() {
  const t = useTranslations("SignInPage");

  return (
    <main>
      <h1>{t("title")}</h1>
      <SignInForm google={googleSignInEnabled} />
    </main>
  );
}
