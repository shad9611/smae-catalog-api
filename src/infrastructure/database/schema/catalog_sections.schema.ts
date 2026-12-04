import {
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { catalogEditions } from "./catalog_editions.schema.js";
import { foodGroups } from "./food_groups.schema.js";
import { foodSubgroups } from "./food_subgroups.schema.js";

export const catalogSections = pgTable(
  "catalog_sections",
  {
    id: uuid("id").primaryKey(),
    editionId: uuid("edition_id")
      .notNull()
      .references(() => catalogEditions.id),
    groupId: uuid("group_id")
      .notNull()
      .references(() => foodGroups.id),
    subgroupId: uuid("subgroup_id").references(() => foodSubgroups.id),
    code: varchar("code", { length: 80 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    printedPageStart: integer("printed_page_start"),
    printedPageEnd: integer("printed_page_end"),
    sortOrder: integer("sort_order").notNull().default(0),
    notes: text("notes"),
  },
  (table) => [
    uniqueIndex("catalog_sections_edition_id_code_unique").on(
      table.editionId,
      table.code,
    ),
    index("catalog_sections_edition_id_sort_order_idx").on(
      table.editionId,
      table.sortOrder,
    ),
  ],
);
