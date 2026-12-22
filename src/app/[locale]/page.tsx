import { useTranslations } from "next-intl";
import { PrivacySettingsLink } from "@/components/consent/privacy-settings-link";

/** A placeholder until the home page is designed */
export default function Home() {
  const t = useTranslations("HomePage");

  return (
    <div className="flex flex-1 flex-col">
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-page text-center">
        <h1 className="text-balance font-semibold text-3xl tracking-tight">
          {t("title")}
        </h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </main>
      <footer className="flex justify-center p-4">
        <PrivacySettingsLink />
      </footer>
    </div>
  );
}
