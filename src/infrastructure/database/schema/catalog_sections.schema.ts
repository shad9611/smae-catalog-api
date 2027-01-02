import { sql } from "drizzle-orm";

import {
  check,
  foreignKey,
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
    groupId: uuid("group_id").references(() => foodGroups.id),
    subgroupId: uuid("subgroup_id"),
    code: varchar("code", { length: 80 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    printedPageStart: integer("printed_page_start"),
    printedPageEnd: integer("printed_page_end"),
    sortOrder: integer("sort_order").notNull().default(0),
    notes: text("notes"),
  },
  (table) => [
    check(
      "catalog_sections_subgroup_requires_group_check",
      // A section may be unclassified, but a subgroup can never stand alone.
      // The composite FK below validates subgroup ownership when both exist.
      sql`${table.subgroupId} IS NULL OR ${table.groupId} IS NOT NULL`,
    ),
    foreignKey({
      name: "catalog_sections_subgroup_group_fk",
      columns: [table.subgroupId, table.groupId],
      foreignColumns: [foodSubgroups.id, foodSubgroups.groupId],
    }),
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
