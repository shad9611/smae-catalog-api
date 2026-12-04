import {
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { editionFoodRelationTypeEnum } from "./enums.schema.js";
import { foods } from "./foods.schema.js";

export const foodEditionRelations = pgTable(
  "food_edition_relations",
  {
    id: uuid("id").primaryKey(),
    sourceFoodId: uuid("source_food_id")
      .notNull()
      .references(() => foods.id),
    targetFoodId: uuid("target_food_id").references(() => foods.id),
    relationType: editionFoodRelationTypeEnum("relation_type").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("food_edition_relations_source_target_type_unique").on(
      table.sourceFoodId,
      table.targetFoodId,
      table.relationType,
    ),
  ],
);
