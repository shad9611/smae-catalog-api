import {
  foreignKey,
  numeric,
  pgTable,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { foodGroups } from "../food_groups.schema.js";
import { foodSubgroups } from "../food_subgroups.schema.js";
import { preparedFoodPortions } from "./prepared_food_portions.schema.js";

export const preparedFoodEquivalents = pgTable(
  "prepared_food_equivalents",
  {
    id: uuid("id").primaryKey(),
    preparedFoodPortionId: uuid("prepared_food_portion_id")
      .notNull()
      .references(() => preparedFoodPortions.id),
    groupId: uuid("group_id")
      .notNull()
      .references(() => foodGroups.id),
    subgroupId: uuid("subgroup_id"),
    equivalentQuantity: numeric("equivalent_quantity", {
      precision: 12,
      scale: 4,
    }),
    originalValueText: varchar("original_value_text", { length: 40 }),
  },
  (table) => [
    foreignKey({
      name: "prepared_food_equivalents_subgroup_group_fk",
      columns: [table.subgroupId, table.groupId],
      foreignColumns: [foodSubgroups.id, foodSubgroups.groupId],
    }),
    uniqueIndex("prepared_food_equivalents_portion_group_subgroup_unique")
      .on(table.preparedFoodPortionId, table.groupId, table.subgroupId)
      .nullsNotDistinct(),
  ],
);
