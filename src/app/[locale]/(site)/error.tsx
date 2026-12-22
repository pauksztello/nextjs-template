"use client";

import type { ErrorInfo } from "next/error";
import { ErrorPage } from "@/components/error-page";

/** A page failed. The header stays */
export default function SiteError({ retry }: ErrorInfo) {
  return <ErrorPage retry={retry} />;
}
