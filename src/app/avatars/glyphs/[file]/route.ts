import { Avatar, Style } from "@dicebear/core";
import glyphs from "@dicebear/styles/glyphs.json" with { type: "json" };
import { glyphSeedFromFile } from "@/lib/glyph";

// Built once per server instance
const style = new Style(glyphs);

/**
 * A glyph as SVG, at `/avatars/glyphs/<seed>.svg`. The same seed always draws the same glyph, so the browser and
 * Vercel's CDN keep it for a year. Its CSP is in next.config.ts. The proxy skips paths with a dot, so this isn't localized
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/avatars/glyphs/[file]">,
) {
  const seed = glyphSeedFromFile((await params).file);
  if (!seed) {
    return new Response(null, { status: 404 });
  }

  return new Response(new Avatar(style, { seed }).toString(), {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
    },
  });
}
