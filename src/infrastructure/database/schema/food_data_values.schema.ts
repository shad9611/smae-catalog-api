import {
  boolean,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { dataDefinitions } from "./data_definitions.schema.js";
import { dataValueStatusEnum } from "./enums.schema.js";
import { foodPortions } from "./food_portions.schema.js";

export const foodDataValues = pgTable(
  "food_data_values",
  {
    id: uuid("id").primaryKey(),
    portionId: uuid("portion_id")
      .notNull()
      .references(() => foodPortions.id),
    definitionId: uuid("definition_id")
      .notNull()
      .references(() => dataDefinitions.id),
    numericValue: numeric("numeric_value", { precision: 16, scale: 6 }),
    textValue: text("text_value"),
    booleanValue: boolean("boolean_value"),
    valueStatus: dataValueStatusEnum("value_status").notNull().default("known"),
    originalValueText: varchar("original_value_text", { length: 80 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex("food_data_values_portion_id_definition_id_unique").on(
      table.portionId,
      table.definitionId,
    ),
    index("food_data_values_definition_id_idx").on(table.definitionId),
  ],
);
