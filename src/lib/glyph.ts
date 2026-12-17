/**
 * Glyphs: avatars drawn by DiceBear's Glyphs style from a seed, and served by our own route (docs/adr/0003-serve-glyphs-from-a-route.md).
 * A saved glyph is its route URL in the user's `image`. For the browser and the server alike
 */

const GLYPHS_PATH = "/avatars/glyphs/";

/** Whether a seed is allowed: short and plain, so it's safe in a URL path and the route needs no other checks */
export function isGlyphSeed(seed: string) {
  return /^[a-z0-9_]{1,32}$/.test(seed);
}

/** A glyph's URL from its seed, served by src/app/avatars/glyphs/[file]/route.ts */
export function glyphUrl(seed: string) {
  return `${GLYPHS_PATH}${seed}.svg`;
}

/** The seed in a glyph's file name, `<seed>.svg`, or `undefined` if it isn't one */
export function glyphSeedFromFile(file: string) {
  const seed = file.match(/^(.+)\.svg$/)?.[1];
  return seed && isGlyphSeed(seed) ? seed : undefined;
}

/** The seed in a glyph URL, or `undefined` if it isn't one */
export function glyphSeedFrom(url: string) {
  return url.startsWith(GLYPHS_PATH)
    ? glyphSeedFromFile(url.slice(GLYPHS_PATH.length))
    : undefined;
}

/** A random seed, for the picker's tiles */
export function randomGlyphSeed() {
  return crypto.randomUUID().replaceAll("-", "").slice(0, 12);
}

/** The seed for a handle, which may also have dots. The picker's first tile, so it's the same each time */
export function glyphSeedForHandle(handle: string) {
  const seed = handle
    .toLowerCase()
    .replaceAll(/[^a-z0-9_]/g, "_")
    .slice(0, 32);
  return isGlyphSeed(seed) ? seed : randomGlyphSeed();
}

/** What the Glyphs style remixes. CC BY 4.0, so the picker credits it and says it was changed */
export const GLYPHS_CREDIT = {
  work: "Abstract Avatars",
  author: "Matt Houser",
  source: "https://www.figma.com/community/file/1249154526125777853",
  license: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
};
