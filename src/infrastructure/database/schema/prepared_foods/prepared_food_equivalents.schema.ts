import {
  index,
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
    subgroupId: uuid("subgroup_id").references(() => foodSubgroups.id),
    equivalentQuantity: numeric("equivalent_quantity", {
      precision: 12,
      scale: 4,
    }),
    originalValueText: varchar("original_value_text", { length: 40 }),
  },
  (table) => [
    uniqueIndex("prepared_food_equivalents_portion_group_subgroup_unique").on(
      table.preparedFoodPortionId,
      table.groupId,
      table.subgroupId,
    ),
  ],
);
