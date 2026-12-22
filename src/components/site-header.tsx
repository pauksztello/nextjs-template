"use client";

import { type PropsWithChildren, useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { recolorSafariBars } from "@/lib/safari-bars";

/** Pixels to scroll in one direction before the header reacts, so small jitters don't toggle it */
const SCROLL_THRESHOLD = 8;

/**
 * The site's name, with `children` at the right. Sticky: it slides away on scrolling down and comes back on scrolling up.
 * Only a transform animates, so the page isn't laid out again while the header moves
 */
export function SiteHeader({ children }: PropsWithChildren) {
  const ref = useRef<HTMLElement>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    // iOS Safari reports positions past both ends while the page bounces, and the bounce
    // back would read as a change of direction. Clamped, a bounce is no movement at all.
    // The maximum is measured each time because Safari's toolbars change the viewport height
    function scrollPosition() {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return Math.min(Math.max(window.scrollY, 0), Math.max(max, 0));
    }

    let lastY = scrollPosition();

    function onScroll() {
      const y = scrollPosition();
      const delta = y - lastY;
      if (Math.abs(delta) < SCROLL_THRESHOLD) return;
      // Stays visible until the page has scrolled past the header itself
      setHidden(delta > 0 && y > (ref.current?.offsetHeight ?? 0));
      lastY = y;
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // The device can change its look, which the System theme follows. Here as the header is on every page
  useEffect(() => {
    const systemLook = matchMedia("(prefers-color-scheme: dark)");
    systemLook.addEventListener("change", recolorSafariBars);
    return () => systemLook.removeEventListener("change", recolorSafariBars);
  }, []);

  return (
    <header
      ref={ref}
      data-hidden={hidden || undefined}
      // Keyboard focus inside the header brings it back
      className="sticky top-0 z-50 flex h-(--header-height) items-center justify-between bg-background px-page transition-transform duration-300 ease-out data-hidden:not-focus-within:-translate-y-full"
    >
      <Link
        href="/"
        // The area to tap is 44 tall
        className="relative rounded-md font-semibold text-lg tracking-tight outline-none after:absolute after:-inset-y-2.5 after:inset-x-0 focus-visible:ring-2 focus-visible:ring-ring"
      >
        Cathoclesia
      </Link>
      <div className="flex items-center gap-1">{children}</div>
    </header>
  );
}
