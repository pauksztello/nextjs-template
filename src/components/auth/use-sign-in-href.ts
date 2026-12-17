import { usePathname } from "@/i18n/navigation";

/** Sign-in, coming back to this page afterwards */
export function useSignInHref() {
  const pathname = usePathname();
  return { pathname: "/sign-in", query: { next: pathname } } as const;
}
