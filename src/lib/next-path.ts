/**
 * `?next=` without the language, if it's a page on this site, or `/`.
 * Anything that resolves to another origin (`https://evil.com`, `//evil.com`, `/\evil.com`, `javascript:`) gives `/`
 */
export function nextPath(searchParams: URLSearchParams, origin: string) {
  const next = searchParams.get("next") ?? "/";

  try {
    const url = new URL(next, origin);
    return url.origin === origin ? url.pathname + url.search : "/";
  } catch {
    return "/";
  }
}
