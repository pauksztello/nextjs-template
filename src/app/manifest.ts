import type { MetadataRoute } from "next";
import { themeColors } from "@/lib/theme-colors";

/** Lets visitors install the site as an app. Why there's no service worker: docs/research/pwa.md */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Cathoclesia",
    // Redirects to the visitor's language
    start_url: "/",
    display: "standalone",
    // Until the page loads. Then the ThemeProvider's `themeColor` takes over
    background_color: themeColors.light,
    theme_color: themeColors.light,
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      // The same file: its mark is inside the circle Android may crop to
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
