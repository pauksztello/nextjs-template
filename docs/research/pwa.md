# Installing the site as an app (PWA)

Researched 2026-12-23 against Next.js 16.5.3, `@wrksz/themes` 2.1.2, Safari 26 and Chrome's current docs.

## What was built

A manifest (`src/app/manifest.ts`), two icons in `public/`, and `themeColor` on the `ThemeProvider`. No service worker.

- **Installing needs no service worker.** Safari on iOS 26 has [no requirements at all](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/), and uses the manifest's icons. Chrome [dropped the requirement](https://developer.chrome.com/blog/update-install-criteria) for its menu's install, and needs [a name, 192 and 512 px icons, `start_url` and `display`](https://web.dev/articles/install-criteria.md). That post, from 2023, says Chrome's automatic prompt still needs one with a `fetch` handler. Newer secondary sources disagree.
- **Chrome has an offline page of its own** for installed apps, with [the icon and "You are offline"](https://developer.chrome.com/blog/default-offline).
- **One manifest for both languages.** The name is the same in both, and `start_url: "/"` redirects to the visitor's language. If the name or shortcuts need translating, Chrome 148 has [`name_localized` and others](https://developer.chrome.com/blog/manifest-localization).
- **`theme-color` follows the theme picked on the site**, which a `prefers-color-scheme` media query wouldn't. Sources disagree on whether iOS 26 uses it in installed apps. Where it doesn't, Safari takes the page's own background, which is the same color.
- **No `apple-icon`.** It would [override the manifest's icons](https://firt.dev/notes/pwa-ios/) on iOS, with the same picture.

## When a feature needs a service worker

Write it in `src/`, and register it with `navigator.serviceWorker.register(new URL("./service-worker.ts", import.meta.url), { scope: "/" })`. Turbopack bundles it and Next.js sends the header for the scope (`node_modules/next/dist/docs/app/guides/migrating/turbopack.md`).

- **Push notifications:** `push` and `notificationclick` handlers, VAPID keys, and a table of subscriptions per account. On iOS they work [only in an installed app](https://firt.dev/notes/pwa-ios/), and the permission has to be [asked for on a tap](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
- **Reading offline:** [Serwist](https://serwist.pages.dev/docs/next/turbo), through `@serwist/turbopack`, its package for Turbopack. Pages here have the account in their HTML, so saved ones would have to leave it out, or be deleted on signing out.
- **Losing the connection while the site is open** needs no service worker: `experimental.useOffline` retries navigation and Server Actions (`node_modules/next/dist/docs/app/guides/offline-support.md`). It isn't on, because actions would then wait for the connection, where settings now show an error at once.
