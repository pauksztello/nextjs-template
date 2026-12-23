import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { localeOrDefault, routing } from "@/i18n/routing";
import { themeColors } from "@/lib/theme-colors";

export const alt = "Cathoclesia";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Draws the images during the build. The layout's own doesn't reach this file */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/** The picture shown when a link is shared, for every page without its own. In Geist, the default font of `ImageResponse` */
export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = localeOrDefault((await params).locale);
  const t = await getTranslations({ locale, namespace: "Metadata" });

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: 96,
        background: themeColors.dark,
        color: themeColors.light,
      }}
    >
      <div style={{ fontSize: 120 }}>{t("title")}</div>
      <div style={{ fontSize: 48, opacity: 0.65 }}>{t("description")}</div>
    </div>,
    size,
  );
}
