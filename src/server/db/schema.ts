import { defineRelations } from "drizzle-orm";
import * as p from "drizzle-orm/pg-core";
import { users } from "@/server/db/auth-schema";

/** Example table, replace with your own. `snakeCase` names columns for you: `authorId` becomes `author_id`. */
export const posts = p.snakeCase.table(
  "posts",
  {
    id: p.uuid().defaultRandom().primaryKey(),
    title: p.text().notNull(),
    authorId: p
      .uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: p.timestamp().defaultNow().notNull(),
  },
  (table) => [p.index().on(table.authorId)],
);

// Relations added to `users` or `accounts` here are overwritten by `authRelations`
export const relations = defineRelations({ users, posts }, (r) => ({
  posts: {
    author: r.one.users({
      from: r.posts.authorId,
      to: r.users.id,
      optional: false,
    }),
  },
}));
