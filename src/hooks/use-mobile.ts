import { useMediaQuery } from "@/hooks/use-media-query";

/** Below Tailwind's `md` breakpoint, so it switches together with `md:` classes */
export function useIsMobile() {
  return useMediaQuery("(width < 48rem)");
}
