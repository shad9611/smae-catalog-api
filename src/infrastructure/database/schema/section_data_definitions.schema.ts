import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { catalogSections } from "./catalog_sections.schema.js";
import { dataDefinitions } from "./data_definitions.schema.js";

export const sectionDataDefinitions = pgTable(
  "section_data_definitions",
  {
    sectionId: uuid("section_id")
      .notNull()
      .references(() => catalogSections.id),
    definitionId: uuid("definition_id")
      .notNull()
      .references(() => dataDefinitions.id),
    isRequiredColumn: boolean("is_required_column").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    printedLabel: varchar("printed_label", { length: 160 }),
  },
  (table) => [
    primaryKey({
      name: "section_data_definitions_pkey",
      columns: [table.sectionId, table.definitionId],
    }),
    index("section_data_definitions_section_id_sort_order_idx").on(
      table.sectionId,
      table.sortOrder,
    ),
  ],
);
