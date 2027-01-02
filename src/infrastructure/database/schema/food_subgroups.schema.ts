import {
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { foodGroups } from "./food_groups.schema.js";

export const foodSubgroups = pgTable(
  "food_subgroups",
  {
    id: uuid("id").primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => foodGroups.id),
    code: varchar("code", { length: 60 }),
    name: varchar("name", { length: 160 }).notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    uniqueIndex("food_subgroups_id_group_id_unique").on(table.id, table.groupId),
    uniqueIndex("food_subgroups_group_id_name_unique").on(
      table.groupId,
      table.name,
    ),
    index("food_subgroups_group_id_sort_order_idx").on(
      table.groupId,
      table.sortOrder,
    ),
  ],
);
