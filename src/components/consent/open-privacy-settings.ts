import type { MouseEvent } from "react";
import { openSettings } from "@/components/settings/settings-place";

/**
 * `onClick` for c15t's buttons that open its preferences dialog: opens our privacy settings, and `preventDefault` keeps
 * c15t from opening its own. That would take the banner off the page, and bring it back with its entrance playing again
 */
export function openPrivacySettings(event: MouseEvent) {
  event.preventDefault();
  openSettings("consent");
}
