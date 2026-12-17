import {
  emailOTPClient,
  inferAdditionalFields,
  usernameClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { auth } from "@/server/auth";

export const authClient = createAuthClient({
  plugins: [
    emailOTPClient(),
    usernameClient({ displayUsername: false }), // As on the server
    inferAdditionalFields<typeof auth>(),
  ],
});
