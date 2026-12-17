import { useTranslations } from "next-intl";
import Modal from "@/app/[locale]/@modal/modal";
import { SignInForm } from "@/components/auth/sign-in-form";
import { googleSignInEnabled } from "@/server/auth";

// Links to `/sign-in` open this over the current page. Loading the URL directly shows `sign-in/page.tsx`
export default function SignInModal() {
  const t = useTranslations("SignInPage");

  return (
    <Modal title={t("title")}>
      <SignInForm google={googleSignInEnabled} />
    </Modal>
  );
}
