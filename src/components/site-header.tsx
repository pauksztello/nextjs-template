"use client";

import { cn } from "cn";
import { type ReactNode, useEffect, useRef, useState } from "react";

/** Pixels to scroll in one direction before the header reacts, so small jitters don't toggle it */
const SCROLL_THRESHOLD = 8;

/**
 * Sticky header that slides away while scrolling down and comes back on scrolling up.
 * Scroll events are batched into one check per frame, and only a transform animates,
 * so the page isn't laid out again while the header moves
 */
export function SiteHeader({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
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
    let frame = 0;

    function update() {
      frame = 0;
      const y = scrollPosition();
      const delta = y - lastY;
      if (Math.abs(delta) < SCROLL_THRESHOLD) return;
      // Stays visible until the page has scrolled past the header itself
      setHidden(delta > 0 && y > (ref.current?.offsetHeight ?? 0));
      lastY = y;
    }

    function onScroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header
      ref={ref}
      data-hidden={hidden || undefined}
      // Keyboard focus inside the header brings it back
      className={cn(
        "sticky top-0 z-50 flex h-(--header-height) items-center bg-background px-page transition-transform duration-300 ease-out motion-reduce:transition-none data-hidden:not-focus-within:-translate-y-full",
        className,
      )}
    >
      {children}
    </header>
  );
}
