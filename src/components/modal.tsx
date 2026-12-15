"use client";

import { useTranslations } from "next-intl";
import { useId } from "react";
import { useRouter } from "@/i18n/navigation";

type Props = { title: string; children: React.ReactNode };

/**
 * Shows an intercepted route over the page the visitor came from.
 * Closing it goes back, which also takes its URL out of the address bar
 */
export function Modal({ title, children }: Props) {
  const t = useTranslations("Modal");
  const router = useRouter();
  const titleId = useId();

  return (
    <dialog
      ref={(dialog) => {
        dialog?.showModal();
        // Back hides the modal instead of removing it, and Forward shows it again
        return () => dialog?.close();
      }}
      onCancel={() => router.back()} // Escape
      aria-labelledby={titleId}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
      <button type="button" onClick={() => router.back()}>
        {t("close")}
      </button>
    </dialog>
  );
}
