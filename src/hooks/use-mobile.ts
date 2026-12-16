import { useSyncExternalStore } from "react";

/** Below Tailwind's `md` breakpoint, so it switches together with `md:` classes */
const query = "(width < 48rem)";

function subscribe(onChange: () => void) {
  const list = matchMedia(query);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}

/** Server rendering and hydration always see `false` */
export function useIsMobile() {
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => false,
  );
}
