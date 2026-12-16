### Version

3.3.0 (`c15t`, `@c15t/nextjs`, `@c15t/core`), with `next` 16.5.1 (App Router, Turbopack, `cacheComponents: true`) and `react` / `react-dom` 19.3.1

### Steps to reproduce

1. `c15t.config.ts` with at least one entry in `scripts`, for example:

   ```ts
   import { gtag } from "@c15t/integrations/google-tag";
   import { defineConsentConfig } from "c15t/next";

   export default defineConsentConfig({
     backendURL: "/api/c15t",
     scripts: [gtag({ id: "G-XXXXXXX", category: "measurement" })],
   });
   ```

2. `ConsentRoot` in the root layout, with `state` from `resolveConsent()`, so the server script start is on:

   ```tsx
   <ConsentRoot state={resolveConsent({ language })}>{children}</ConsentRoot>
   ```

3. A catch-all page that sends unknown URLs to `not-found.tsx`, with no `<Suspense>` or `loading.tsx` above it:

   ```tsx
   // app/[...not-found]/page.tsx
   import { notFound } from "next/navigation";

   export default function CatchAllPage() {
     notFound();
   }
   ```

4. Run `next dev` and open any unknown URL.

### Expected behavior

The not-found page renders without console errors from `ConsentRoot`.

### Actual behavior

React logs this, pointing at `ConsentRoot`:

```
Encountered a script tag while rendering React component. Scripts inside React components are never executed when rendering on the client. Consider using template tag instead (https://developer.mozilla.org/en-US/docs/Web/HTML/Element/template).
```

The consent banner and scripts still work: the warning is the only symptom, and it only exists in React's development build. In my testing it showed on the first load of the route after the dev server started.

### Additional context

**Cause.** `notFound()` thrown during the server render, with no Suspense boundary above it, makes Next send its error document (`<html id="__next_error__">`). The browser then renders the whole tree with `createRoot()` instead of hydrating it, so `ConsentRoot` renders on the client.

On the client, the server script start in `@c15t/nextjs/dist/root.js` still renders a `<script>`, only empty:

```js
if (typeof document !== "undefined")
  return jsx("script", { dangerouslySetInnerHTML: { __html: "" }, suppressHydrationWarning: true });
```

React warns whenever it creates an executable `<script>` element on the client, whatever its content. It skips the warning only for data blocks: a `type` that isn't JavaScript (`isScriptDataBlock` in `react-dom-client.development.js`).

**Suggested fix.** The client copy of that script is empty and exists only so hydration matches the server's HTML. Giving it a non-JavaScript `type` on the client keeps the hydration match and avoids the warning, with `suppressHydrationWarning` (already set) covering the attribute difference:

```js
if (typeof document !== "undefined")
  return jsx("script", {
    type: "text/plain",
    dangerouslySetInnerHTML: { __html: "" },
    suppressHydrationWarning: true,
  });
```

[onejs/one#944](https://github.com/onejs/one/pull/944) fixed the same warning this way, with `type="application/json"`.

**Workaround.** `scriptLoader: { serverStart: false }` removes the script, but then every `scripts` entry starts after hydration instead of from the HTML.

**Related.** The same warning has been reported for other libraries that render inline scripts in a layout on Next.js `notFound()` pages, for example [pacocoursey/next-themes#387](https://github.com/pacocoursey/next-themes/issues/387) and [shadcn-ui/ui#10104](https://github.com/shadcn-ui/ui/issues/10104).
