import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { catalogSections } from "./catalog_sections.schema.js";

export const foods = pgTable(
  "foods",
  {
    id: uuid("id").primaryKey(),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => catalogSections.id),
    name: varchar("name", { length: 240 }).notNull(),
    description: text("description"),
    sourcePage: integer("source_page"),
    sourceRowOrder: integer("source_row_order"),
    sourceNote: text("source_note"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("foods_section_id_source_row_order_idx").on(
      table.sectionId,
      table.sourceRowOrder,
    ),
    index("foods_section_id_name_idx").on(table.sectionId, table.name),
  ],
);
