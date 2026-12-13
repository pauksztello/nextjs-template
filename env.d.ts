// Replaces the default `process.env` type. Keep this file in the root with no
// top-level imports, and keep `skipLibCheck` on, or it may stop working.
declare namespace NodeJS {
  interface Process {
    env: import("./src/server/env").ProcessEnv;
  }
}
