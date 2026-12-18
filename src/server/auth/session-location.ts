/** Where a session signed in from: a city and an ISO 3166-1 country code, either `null` when unknown */
export type SessionLocation = { city: string | null; country: string | null };

/** The header's value percent-decoded, as Vercel encodes non-ASCII city names, or `null` if it's missing or malformed */
function decoded(value: string | null) {
  if (!value) return null;
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/**
 * Where a request comes from, by Vercel's geolocation headers. Both `null` off Vercel, as in local dev.
 * Read from the headers by hand, not with `geolocation()` from `@vercel/functions`, so malformed values give `null`:
 * it decodes the city too, but throws on a malformed one, and passes the country on unchecked.
 * DOCS: https://vercel.com/docs/headers/request-headers.md
 */
export function sessionLocation(headers: Headers | undefined): SessionLocation {
  const country = headers?.get("x-vercel-ip-country")?.toUpperCase() ?? "";

  return {
    city: decoded(headers?.get("x-vercel-ip-city") ?? null),
    country: /^[A-Z]{2}$/.test(country) ? country : null,
  };
}
