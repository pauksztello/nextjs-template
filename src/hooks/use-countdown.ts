import { useLayoutEffect, useState } from "react";

/** Whole seconds left until `until` (a `Date.now()` time), ticking down to 0. 0 when there's no `until` */
export function useCountdown(until: number | undefined) {
  const [now, setNow] = useState(Date.now);

  // Before paint, so a new `until` never shows with an old `now`
  useLayoutEffect(() => {
    if (!until) return;
    setNow(Date.now());
    const timer = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= until) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);

  return until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
}
