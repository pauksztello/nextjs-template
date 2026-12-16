import { getTranslations } from "next-intl/server";
import { SignInLink } from "@/components/auth/sign-in-link";
import { Button } from "@/components/ui/button";
import { signOut } from "@/server/auth/actions";
import { getCurrentUser } from "@/server/auth/current-user";

/** A sign-out button for signed-in visitors, a sign-in link for everyone else. Reads the request, so render it inside `<Suspense>` */
export async function SignInOrOut() {
  const [t, user] = await Promise.all([
    getTranslations("SignInOrOut"),
    getCurrentUser(),
  ]);

  if (!user) return <SignInLink>{t("signIn")}</SignInLink>;

  return (
    <form action={signOut}>
      <Button type="submit" variant="link" size="sm">
        {t("signOut")}
      </Button>
    </form>
  );
}
