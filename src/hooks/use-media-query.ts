import { useSyncExternalStore } from "react";

// One list per query, shared by every component, so renders only read `matches`
const lists = new Map<string, MediaQueryList>();

function getList(query: string) {
  let list = lists.get(query);
  if (!list) {
    list = matchMedia(query);
    lists.set(query, list);
  }
  return list;
}

/** Whether a media query matches. Server rendering and hydration always see `false` */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = getList(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => getList(query).matches,
    () => false,
  );
}
