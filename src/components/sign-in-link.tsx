"use client";

import { Link, usePathname } from "@/i18n/navigation";

/** Opens sign-in, which comes back to this page afterwards */
export function SignInLink({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <Link href={{ pathname: "/sign-in", query: { next: pathname } }}>
      {children}
    </Link>
  );
}
