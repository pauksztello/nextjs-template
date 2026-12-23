# Serve glyphs from our own route, not the bucket

A glyph is saved as a URL to our route, `/avatars/glyphs/<seed>.svg`, which draws it with DiceBear on the server and lets the CDN cache it for a year. So `users.image` stays a plain URL that any `<img>` can show, and picking a glyph writes nothing to storage. We rejected storing a special `dicebear:` string in `image`, which every place that shows an avatar would have to understand, and rendering each pick to a WebP in the bucket, which costs a write per pick. Only the Glyphs style is offered, and it is CC BY 4.0, so the picker credits Matt Houser.

## Consequences

- DiceBear stays on a caret range, by choice. If an update changes how Glyphs is drawn, every saved glyph changes with it.
- `/api/auth/update-user` stays open for the profile and the language switcher, and over HTTP takes only the fields we list, which `image` isn't among (`httpBodyKeys` in `src/server/auth/index.ts`). So only our Server Actions set `image`, and they accept only a glyph seed, an uploaded photo or nothing.
