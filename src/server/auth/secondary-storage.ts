import { Redis } from "@upstash/redis";
import type { SecondaryStorage } from "better-auth";

// From UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
const redis = Redis.fromEnv({
  // Better Auth parses the stored JSON itself
  automaticDeserialization: false,
});

const prefix = (key: string) => `better-auth:${key}`;

/** Stores Better Auth sessions, sign-in codes and rate limits in Upstash */
export const secondaryStorage: SecondaryStorage = {
  get: (key) => redis.get(prefix(key)),
  getAndDelete: (key) => redis.getdel(prefix(key)),
  increment: async (key, ttl) => {
    const [count] = await redis
      .multi()
      .incr(prefix(key))
      .expire(prefix(key), ttl, "NX")
      .exec();

    return count;
  },
  set: (key, value, ttl) =>
    redis.set(prefix(key), value, ttl ? { ex: ttl } : undefined),
  delete: async (key) => {
    await redis.del(prefix(key));
  },
};
