import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { authRelations } from "@/server/db/auth-schema";
import { relations } from "@/server/db/schema";

export const db = drizzle({
  connection: process.env.DATABASE_URL,
  // Order matters: authRelations is a partial and must come last
  relations: { ...relations, ...authRelations },
});

// Releases idle connections before a Vercel function suspends
attachDatabasePool(db.$client);
