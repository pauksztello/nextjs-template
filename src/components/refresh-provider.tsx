"use client";

import {
  createContext,
  type PropsWithChildren,
  use,
  useEffect,
  useEffectEvent,
  useRef,
  useTransition,
} from "react";
import { useRouter } from "@/i18n/navigation";

const RefreshContext = createContext<() => void>(() => {});

/**
 * Loads the page's server data again, after a change saved from the browser. Use it instead of `router.refresh()`, which
 * Next drops without a word when the browser goes back while the answer is still coming in. In settings that's easy to
 * do, as closing them or a screen goes back too: the old name then stayed on the page until something else refreshed it
 */
export const useRefresh = () => use(RefreshContext);

/** Around the whole site, so a refresh outlives the field or window that asked for it */
export function RefreshProvider({ children }: PropsWithChildren) {
  const router = useRouter();
  // Until what it loaded is on the page, or it was dropped
  const [refreshing, startRefreshing] = useTransition();
  /** The address the refresh in progress is for */
  const refreshedUrl = useRef<string | null>(null);

  const refresh = () => {
    refreshedUrl.current = window.location.href;
    startRefreshing(() => router.refresh());
  };

  // Another address by the end means it may have been dropped. Not a `popstate` listener: going back ends `refreshing`
  // before one added after Next's own would run
  const finish = useEffectEvent(() => {
    const url = refreshedUrl.current;
    refreshedUrl.current = null;
    if (url !== null && url !== window.location.href) refresh();
  });
  useEffect(() => {
    if (!refreshing) finish();
  }, [refreshing]);

  return <RefreshContext value={refresh}>{children}</RefreshContext>;
}
