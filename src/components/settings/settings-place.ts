"use client";

import { hotkey } from "@tanstack/react-hotkeys";
import { createSerializer, parseAsStringLiteral, useQueryState } from "nuqs";
import { createContext, use } from "react";

/**
 * Places in settings that `?settings=` can open. `all` is settings opened at nowhere in particular: the list of them on
 * mobile, the first tab on larger screens. Each other one is a screen opened from the list, or the tab it's in, except
 * `consent`, for the consent banner: on mobile the privacy settings in a window of their own. On sign-in, which has no
 * settings, only `consent` opens.
 * Steps inside them, like changing the email address, aren't here, so a refresh doesn't bring one back half-done
 */
const settingsPlaces = [
  "all",
  "profile",
  "sign-in-methods",
  "devices",
  "appearance",
  "language",
  "privacy",
  "consent",
] as const;
export type SettingsPlace = (typeof settingsPlaces)[number];

const settingsPlace = parseAsStringLiteral(settingsPlaces);
const serialize = createSerializer({ settings: settingsPlace });

/**
 * Opens settings from anywhere. With Shift, as Safari keeps ⌘, for its own settings. The comma by its place on the
 * keyboard, as with Shift it types another character, not the same one on each layout
 */
export const settingsHotkey = hotkey("Mod+Shift+[Comma]");

/** The place in the URL. Null when settings are closed, as with any other value. Reads the URL, so render it inside `<Suspense>` */
export const useSettingsPlace = () =>
  useQueryState("settings", settingsPlace)[0];

/** The place in the URL outside React, for event handlers */
const currentPlace = () =>
  settingsPlace.parse(
    new URLSearchParams(window.location.search).get("settings") ?? "",
  );

/** The current URL with settings open at a place, or closed */
const urlWith = (place: SettingsPlace | null) =>
  serialize(window.location.href, { settings: place });

/**
 * The places under the current one in the history, as pushed here, null being the page itself. With it, closing goes
 * back instead of leaving entries behind, and never off the site when settings opened from a link.
 * Kept here, not in the entries' state, because Next rewrites that state after a Server Action refreshes the page
 */
let trail: (SettingsPlace | null)[] = [];

/** While the browser goes back, which takes a moment: a second tap would go back twice */
let goingBack = false;

const goBack = (steps: number) => {
  goingBack = true;
  window.history.go(-steps);
};

// Next.js: useSearchParams follows the History API, without a server request

/** Opens settings at a place, from an event handler, with a history entry of its own so Back closes it. Not a hook like nuqs' setter, so callers need no `<Suspense>` */
export function openSettings(place: SettingsPlace) {
  trail.push(currentPlace());
  window.history.pushState(null, "", urlWith(place));
}

/** After the language changes: the entries under settings are in the old one, so closing mustn't go back to them */
export function forgetTrail() {
  trail = [];
}

/** Moves to a place next to the current one, as tabs do, with no history entry */
export function switchSettings(place: SettingsPlace) {
  window.history.replaceState(null, "", urlWith(place));
}

/** Saves a field that's being typed in: fields save on losing focus, which leaving their screen doesn't take from them everywhere */
function saveField() {
  if (document.activeElement instanceof HTMLInputElement)
    document.activeElement.blur();
}

/** Closes settings from any place in them */
export function closeSettings() {
  saveField();
  if (goingBack) return;
  const page = trail.lastIndexOf(null);
  if (page !== -1) return goBack(trail.length - page);
  window.history.replaceState(null, "", urlWith(null));
}

/** From a screen on mobile to the list of all settings */
function closeScreen() {
  saveField();
  if (goingBack) return;
  if (trail.at(-1) === "all") return goBack(1);
  switchSettings("all");
}

/** Keeps up with the browser's Back and Forward */
function followHistory() {
  goingBack = false;
  const place = currentPlace();
  saveField();
  // Back is to one of the places under this one. After Forward, what's under it is unknown
  trail = trail.slice(0, Math.max(trail.lastIndexOf(place), 0));
}

// Here, not in an effect, as the trail is this module's too, and more than one dialog opens from it
if (typeof window !== "undefined")
  window.addEventListener("popstate", followHistory);

/** The place settings are open at, for the screens on mobile and the tabs on larger screens. Not from the URL: it stays while settings close, so what's in them doesn't change on the way out */
export const SettingsPlaceContext = createContext<SettingsPlace | null>(null);

/** `open` and `onOpenChange` for the ResponsiveDialog that's the screen of a place */
export function useSettingsScreen(place: SettingsPlace) {
  return {
    open: use(SettingsPlaceContext) === place,
    onOpenChange: (open: boolean) =>
      open ? openSettings(place) : closeScreen(),
  };
}
