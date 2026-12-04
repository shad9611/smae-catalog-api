import {
  date,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { editionStatusEnum } from "./enums.schema.js";

export const catalogEditions = pgTable(
  "catalog_editions",
  {
    id: uuid("id").primaryKey(),
    editionNumber: integer("edition_number").notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    publicationDate: date("publication_date"),
    publisher: varchar("publisher", { length: 180 }),
    sourceIsbn: varchar("source_isbn", { length: 30 }),
    status: editionStatusEnum("status").notNull().default("draft"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("catalog_editions_edition_number_unique").on(
      table.editionNumber,
    ),
  ],
);
