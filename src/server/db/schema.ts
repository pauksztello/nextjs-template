import { defineRelations } from "drizzle-orm";
import { users } from "@/server/db/auth-schema";

// The app's own tables go in this file, with `p.snakeCase.table` from drizzle-orm/pg-core
// so `authorId` becomes `author_id`, and their relations below.
// Relations added to `users` or `accounts` here are overwritten by `authRelations`
export const relations = defineRelations({ users });
