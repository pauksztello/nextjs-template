import { type DefaultTheme, useTheme } from "@wrksz/themes/client";
import { flushSync } from "react-dom";
import { recolorSafariBars } from "@/lib/safari-bars";

export type Theme = DefaultTheme;

const pressEvents = ["pointerdown", "mousedown", "touchstart", "click"];

/** While the new theme is revealed, the page is a snapshot and every press lands on <html>. Dialogs and menus would take that for a press outside them and close */
const ignorePressOnPage = (event: Event) => {
  if (event.target === document.documentElement) event.stopPropagation();
};

/**
 * The theme, and a `switchTheme` that reveals the new one with the animation in globals.css.
 * `theme` and `systemTheme` are unknown until React loads in the browser
 */
export function useSwitchTheme() {
  const { theme, systemTheme, resolvedTheme, setTheme } = useTheme();

  const switchTheme = (next: Theme) => {
    const update = () => setTheme(next);
    const nextLook = next === "system" ? systemTheme : next;
    // Instant when the page keeps its look, where the browser can't animate it,
    // or the visitor asked for less motion. The reveal goes bottom up, so with
    // nothing else changing the header's icon would update last
    if (
      nextLook === resolvedTheme ||
      !document.startViewTransition ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      void update();
      void recolorSafariBars();
      return;
    }
    // The browser snapshots the old theme, then the CSS in globals.css reveals the new one.
    // The theme has to be on the page by the end of the callback, hence flushSync
    const transition = document.startViewTransition({
      update: () => flushSync(update),
      types: ["theme"],
    });
    // On window, so these run before the listeners on the document
    for (const type of pressEvents)
      window.addEventListener(type, ignorePressOnPage, true);
    void transition.finished.finally(() => {
      for (const type of pressEvents)
        window.removeEventListener(type, ignorePressOnPage, true);
      // Not sooner: Safari would look at the snapshot
      void recolorSafariBars();
    });
  };

  return { theme, systemTheme, switchTheme };
}
