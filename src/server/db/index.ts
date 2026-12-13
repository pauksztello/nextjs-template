import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { authRelations } from "@/server/db/auth-schema";
import { relations } from "@/server/db/schema";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Releases idle connections before a Vercel function suspends
attachDatabasePool(pool);

export const db = drizzle({
  client: pool,
  // Order matters: authRelations is a partial and must come last
  relations: { ...relations, ...authRelations },
});
