"use server";

import { headers } from "next/headers";
import { auth } from "@/server/auth";

/** Deleting the session cookie makes Next render the current page again, now signed out */
export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
}
