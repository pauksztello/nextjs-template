/** The username plugin's limits for a handle, in one place for the server (src/server/auth/index.ts)
 * and the handle field, which checks them first to say what's wrong without asking */
export const HANDLE_MIN_LENGTH = 3;
export const HANDLE_MAX_LENGTH = 20;
/** Lowercase, as the plugin stores handles */
export const HANDLE_PATTERN = /^[a-z0-9_.]+$/;
