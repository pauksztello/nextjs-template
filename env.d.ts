// Replaces the default `process.env` type. Keep this file in the root with no
// top-level imports, and keep `skipLibCheck` on, or it may stop working.
declare namespace NodeJS {
  // biome-ignore lint/style/useConsistentTypeDefinitions: only an interface can extend Node's own
  interface Process {
    env: import("@/server/env").ProcessEnv;
  }
}
