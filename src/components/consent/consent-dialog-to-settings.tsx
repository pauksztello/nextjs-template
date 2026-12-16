"use client";

import { useActiveUI, useSetActiveUI } from "c15t/next";
import { useEffect } from "react";
import { openSettings } from "@/components/settings/settings-dialog";

/** Wherever c15t opens its preferences dialog, such as the banner's Customize, opens the Privacy tab of our settings instead */
export function ConsentDialogToSettings() {
  const activeUI = useActiveUI();
  const setActiveUI = useSetActiveUI();

  useEffect(() => {
    if (activeUI !== "dialog") return;
    openSettings("privacy");
    // Closes c15t's dialog, which brings its banner back while a choice is still owed
    setActiveUI("none");
  }, [activeUI, setActiveUI]);

  return null;
}
