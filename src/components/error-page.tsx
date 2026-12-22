"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** In place of a page that failed. `retry` fetches and renders it again */
export function ErrorPage({ retry }: { retry: () => void }) {
  const t = useTranslations("ErrorPage");

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-page text-center">
      <div className="flex flex-col gap-2">
        <h1 className="text-balance font-semibold text-3xl tracking-tight">
          {t("title")}
        </h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </div>
      <Button size="lg" onClick={retry}>
        {t("retry")}
      </Button>
    </main>
  );
}
