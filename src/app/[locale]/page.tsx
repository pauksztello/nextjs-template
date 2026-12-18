import { ConsentDialogLink } from "c15t/next";
import { useTranslations } from "next-intl";

/** A placeholder until the home page is designed */
export default function Home() {
  const t = useTranslations("HomePage");
  const tConsent = useTranslations("Consent");

  return (
    <div className="flex flex-1 flex-col">
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-page text-center">
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </main>
      <footer className="p-4 text-center text-sm">
        <ConsentDialogLink>{tConsent("settings")}</ConsentDialogLink>
      </footer>
    </div>
  );
}
