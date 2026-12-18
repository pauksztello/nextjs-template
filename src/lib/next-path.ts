/**
 * `?next=` without the language, if it's a page on this site, or `/`.
 * Anything that resolves to another origin (`https://evil.com`, `//evil.com`, `/\evil.com`, `/.//evil.com`, `javascript:`) gives `/`
 */
export function nextPath(searchParams: URLSearchParams, origin: string) {
  const next = searchParams.get("next") ?? "/";

  try {
    const url = new URL(next, origin);
    // Dot segments collapse, so `/.//evil.com` keeps this origin but comes back as `//evil.com`, another site
    const onThisSite = url.origin === origin && !url.pathname.startsWith("//");
    return onThisSite ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}

/** nextPath for the page the browser is on. In the browser only, like in an event handler */
export function currentNextPath() {
  return nextPath(
    new URLSearchParams(window.location.search),
    window.location.origin,
  );
}
