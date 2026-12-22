"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { createContext, type PropsWithChildren, use, useState } from "react";
import { SignInForm } from "@/components/auth/sign-in-form";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
} from "@/components/responsive-dialog";
import { usePathname } from "@/i18n/navigation";

const OpenSignIn = createContext<(() => void) | null>(null);

/** Opens the SignInDialog around this component, from an event handler. Throws without one */
export function useOpenSignIn() {
  const openSignIn = use(OpenSignIn);
  if (!openSignIn) {
    throw new Error("useOpenSignIn must be used within a SignInDialog.");
  }
  return openSignIn;
}

/**
 * Sign-in in a dialog, a drawer on mobile, which `children` open with useOpenSignIn. It wraps them, so it outlives a
 * menu item that opened it, and stacks on a dialog it's inside. Signing in comes back to the page it opened on, with
 * its query, so open settings open again. With `google`, it offers Google too: pass `googleSignInEnabled`.
 * Reads the URL, so render it inside `<Suspense>`
 */
export function SignInDialog({
  google,
  children,
}: PropsWithChildren<{ google: boolean }>) {
  const t = useTranslations("SignInPage");
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const [open, setOpen] = useState(false);

  return (
    <OpenSignIn value={() => setOpen(true)}>
      {children}
      <ResponsiveDialog title={t("title")} open={open} onOpenChange={setOpen}>
        <ResponsiveDialogBody>
          <SignInForm
            google={google}
            next={search ? `${pathname}?${search}` : pathname}
          />
        </ResponsiveDialogBody>
      </ResponsiveDialog>
    </OpenSignIn>
  );
}
