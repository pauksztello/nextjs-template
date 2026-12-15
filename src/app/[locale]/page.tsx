import { ConsentDialogLink } from "c15t/next";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { DemoModal } from "@/components/demo-modal";
import { DemoToast } from "@/components/demo-toast";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SignInOrOut } from "@/components/sign-in-or-out";
import { ThemeSwitcher } from "@/components/theme-switcher";

export default function Home() {
  const t = useTranslations("HomePage");
  const tConsent = useTranslations("Consent");

  return (
    <div className="flex flex-col flex-1 h-[200vh] items-center justify-center">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-center justify-between py-32 px-6 sm:px-16 sm:items-start">
        <div className="flex w-full flex-wrap items-center justify-between gap-4 text-sm sm:w-auto sm:justify-end sm:self-end">
          <LanguageSwitcher />
          <ThemeSwitcher />
          <DemoModal />
          <DemoToast />
          <Suspense>
            <SignInOrOut />
          </Suspense>
        </div>
        <Image
          className="dark:invert h-5 w-[100px]"
          src="/next.svg"
          alt="Next.js logo"
          width={100}
          height={20}
          preload
        />
        <div className="flex flex-col items-center gap-6 text-center sm:items-start sm:text-left">
          <h1 className="max-w-xs text-3xl font-semibold leading-10 tracking-tight text-black dark:text-zinc-50">
            {t.rich("title", {
              code: (chunks) => (
                <code className="rounded bg-black/[.06] px-1.5 py-0.5 font-mono text-[0.9em] dark:bg-white/[.08]">
                  {chunks}
                </code>
              ),
            })}
          </h1>
          <p className="max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">
            {t.rich("description", {
              templates: (chunks) => (
                <a
                  href="https://vercel.com/templates?framework=next.js&utm_source=create-next-app&utm_medium=appdir-template-tw&utm_campaign=create-next-app"
                  className="font-medium text-zinc-950 dark:text-zinc-50"
                >
                  {chunks}
                </a>
              ),
              learning: (chunks) => (
                <a
                  href="https://nextjs.org/learn?utm_source=create-next-app&utm_medium=appdir-template-tw&utm_campaign=create-next-app"
                  className="font-medium text-zinc-950 dark:text-zinc-50"
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
        </div>
        <div className="flex flex-col gap-4 text-base font-medium sm:flex-row">
          <a
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground px-5 text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] md:w-[158px]"
            href="https://vercel.com/new?utm_source=create-next-app&utm_medium=appdir-template-tw&utm_campaign=create-next-app"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Image
              className="dark:invert h-[14px] w-4"
              src="/vercel.svg"
              alt="Vercel logomark"
              width={16}
              height={14}
            />
            {t("deploy")}
          </a>
          <a
            className="flex h-12 w-full items-center justify-center rounded-full px-5 transition-colors hover:bg-black/[.04] dark:hover:bg-[#1a1a1a] md:w-[158px]"
            href="https://nextjs.org/docs?utm_source=create-next-app&utm_medium=appdir-template-tw&utm_campaign=create-next-app"
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("documentation")}
          </a>
        </div>
      </main>
      <footer className="p-4 text-center text-sm">
        <ConsentDialogLink>{tConsent("settings")}</ConsentDialogLink>
      </footer>
    </div>
  );
}
