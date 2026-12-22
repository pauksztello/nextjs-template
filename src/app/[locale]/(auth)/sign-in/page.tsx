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
    <main className="flex flex-1 flex-col items-center px-page py-8 md:justify-center">
      {/* Looks like the window sign-in opens in elsewhere */}
      <div className="flex w-full max-w-md flex-col gap-6 rounded-(--radius-window) bg-grouped p-(--inset) pt-6 dark:ring-1 dark:ring-foreground/10">
        <h1 className="text-center font-semibold text-2xl tracking-tight">
          {t("title")}
        </h1>
        <SignInForm google={googleSignInEnabled} />
      </div>
    </main>
  );
}
