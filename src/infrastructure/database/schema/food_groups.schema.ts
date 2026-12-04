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

export const foodGroups = pgTable(
  "food_groups",
  {
    id: uuid("id").primaryKey(),
    editionId: uuid("edition_id")
      .notNull()
      .references(() => catalogEditions.id),
    code: varchar("code", { length: 60 }),
    name: varchar("name", { length: 160 }).notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    uniqueIndex("food_groups_edition_id_name_unique").on(
      table.editionId,
      table.name,
    ),
    index("food_groups_edition_id_sort_order_idx").on(
      table.editionId,
      table.sortOrder,
    ),
  ],
);
