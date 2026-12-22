import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function NotFoundPage() {
  const t = useTranslations("NotFoundPage");

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-page text-center">
      <h1 className="text-balance font-semibold text-3xl tracking-tight">
        {t("title")}
      </h1>
      <Link href="/" className={buttonVariants({ size: "lg" })}>
        {t("home")}
      </Link>
    </main>
  );
}
