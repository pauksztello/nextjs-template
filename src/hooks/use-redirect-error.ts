import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * The `?error=` code Better Auth adds when it sends the browser back from a failed Google sign-in or connect.
 * Shown once: it leaves the address with its `error_description`, so a refresh or a shared link doesn't bring it back.
 * Reads the URL, so render it inside `<Suspense>`
 */
export function useRedirectError() {
  const error = useSearchParams().get("error");
  const [shown, setShown] = useState(error);

  useEffect(() => {
    if (error === null) return;
    setShown(error);
    const url = new URL(window.location.href);
    url.searchParams.delete("error");
    url.searchParams.delete("error_description");
    // Keeps the entry's state, which the settings dialog uses to know it opened from a link
    window.history.replaceState(window.history.state, "", url);
  }, [error]);

  return shown;
}
