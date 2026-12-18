import { parseAsString, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";

const errorParams = { error: parseAsString, error_description: parseAsString };

/**
 * The `?error=` code Better Auth adds when it sends the browser back from a failed Google sign-in or connect.
 * Shown once: it leaves the address with its `error_description`, so a refresh or a shared link doesn't bring it back.
 * Reads the URL, so render it inside `<Suspense>`
 */
export function useRedirectError() {
  const [{ error }, setParams] = useQueryStates(errorParams);
  const [shown, setShown] = useState(error);

  useEffect(() => {
    if (error === null) return;
    setShown(error);
    // Clears both keys
    setParams(null);
  }, [error, setParams]);

  return shown;
}
