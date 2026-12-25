import { sql } from "drizzle-orm";
import {
  check,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const releases = sqliteTable(
  "releases",
  {
    id: text().primaryKey(),
    created: text()
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    published: integer({ mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    uniqueIndex("single_published_release")
      .on(t.published)
      .where(sql`${t.published} = 1`),
  ],
);

// A release is a complete snapshot. Position is significant for Arcana sharing.
export const entries = sqliteTable(
  "entries",
  {
    release: text()
      .notNull()
      .references(() => releases.id),
    game: integer().notNull(),
    section: text().notNull(),
    slug: text().notNull(),
    position: integer().notNull(),
    payload: text({ mode: "json" }).notNull(),
    source: text().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.release, t.game, t.section, t.slug] }),
    uniqueIndex("entry_position").on(t.release, t.game, t.section, t.position),
    check("game_number", sql`${t.game} in (1, 2)`),
    check(
      "valid_record",
      sql`json_valid(${t.payload}) and json_type(${t.payload})='object'`,
    ),
    check("has_source", sql`length(trim(${t.source}))>0`),
  ],
);
