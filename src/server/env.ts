import * as z from "zod";

const sharedEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]),
  /** Pooled Neon connection, used by the app */
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  /** Direct Neon connection, used by drizzle-kit migrations and by the consent backend */
  DATABASE_URL_UNPOOLED: z.url({ protocol: /^postgres(ql)?$/ }),
  UPSTASH_REDIS_REST_URL: z.url(),
  UPSTASH_REDIS_REST_TOKEN: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  /** Google sign-in's OAuth client, one per Google project (scripts/google-sign-in-wizard.sh). Without both, there's no Google button */
  GOOGLE_CLIENT_ID: z
    .string()
    .endsWith(".apps.googleusercontent.com")
    .optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().startsWith("re_"),
  /** Sender of all emails, e.g. `My Site <hello@my-site.com>` */
  EMAIL_FROM: z.string().min(1),
  NEXT_PUBLIC_GA_ID: z.string().startsWith("G-"),
});

const vercelEnvSchema = sharedEnvSchema.extend({
  // DOCS: https://vercel.com/docs/environment-variables/system-environment-variables
  VERCEL: z.literal("1"),
  VERCEL_ENV: z.enum(["production", "preview", "development"]),
  VERCEL_URL: z.hostname(),
  VERCEL_PROJECT_PRODUCTION_URL: z.hostname(),
  NEXT_TELEMETRY_DISABLED: z.literal("1"),
  /** The Vercel Blob store for photos. @vercel/blob pairs it with Vercel's own OIDC token */
  BLOB_STORE_ID: z.string().min(1),
  EXPOSE_TESTING_API: z.undefined().optional(),
});

const localEnvSchema = sharedEnvSchema.extend({
  VERCEL: z.undefined().optional(),
  NGROK_URL: z.url().optional(),
  /** The dev Vercel Blob store's read-write token, as there's no OIDC token outside Vercel */
  BLOB_READ_WRITE_TOKEN: z.string().startsWith("vercel_blob_rw_"),
  /** Lets the browser tests hold back what's rendered per request. Set by playwright.config.ts */
  EXPOSE_TESTING_API: z.literal("1").optional(),
});

const envSchema = z
  .discriminatedUnion("VERCEL", [vercelEnvSchema, localEnvSchema])
  // One without the other would turn Google sign-in off without a word
  .refine((env) => !env.GOOGLE_CLIENT_ID === !env.GOOGLE_CLIENT_SECRET, {
    message: "Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither",
    path: ["GOOGLE_CLIENT_SECRET"],
  });

type Env = z.infer<typeof envSchema>;

export const validateEnv = (): Env => {
  const res = envSchema.safeParse(process.env);

  if (!res.success) {
    console.error(
      `Invalid environment variables\n${z.prettifyError(res.error)}`,
    );
    process.exit(1);
  }

  return res.data;
};

const getSiteUrl = (env: Env) => {
  if (env.VERCEL) {
    const host =
      env.VERCEL_ENV === "production"
        ? env.VERCEL_PROJECT_PRODUCTION_URL
        : env.VERCEL_URL;

    return `https://${host}`;
  }

  return env.NGROK_URL ?? "http://localhost:3000";
};

/** Custom variables, set through `env` in next.config.ts. Never put secrets here: they can end up in browser code. */
export const createPublicEnv = (env: Env) => {
  const { origin, host } = new URL(getSiteUrl(env));

  return {
    /** e.g. `https://my-site.com` */
    NEXT_PUBLIC_ORIGIN: origin,
    /** e.g. `my-site.com` or `localhost:3000` */
    NEXT_PUBLIC_HOST: host,
  };
};

/** The type of `process.env`, applied in env.d.ts */
export type ProcessEnv = Env & ReturnType<typeof createPublicEnv>;
