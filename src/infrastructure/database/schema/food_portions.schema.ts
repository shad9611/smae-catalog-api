import {
  index,
  integer,
  numeric,
  pgTable,
  text,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { foods } from "./foods.schema.js";
import { measurementUnits } from "./measurement_units.schema.js";

export const foodPortions = pgTable(
  "food_portions",
  {
    id: uuid("id").primaryKey(),
    foodId: uuid("food_id")
      .notNull()
      .references(() => foods.id),
    suggestedQuantity: numeric("suggested_quantity", {
      precision: 12,
      scale: 4,
    }),
    suggestedQuantityText: varchar("suggested_quantity_text", { length: 80 }),
    unitId: uuid("unit_id").references(() => measurementUnits.id),
    unitOriginal: varchar("unit_original", { length: 100 }),
    grossWeightG: numeric("gross_weight_g", { precision: 12, scale: 4 }),
    grossWeightRoundedG: numeric("gross_weight_rounded_g", {
      precision: 12,
      scale: 4,
    }),
    netWeightG: numeric("net_weight_g", { precision: 12, scale: 4 }),
    portionNotes: text("portion_notes"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    index("food_portions_food_id_sort_order_idx").on(
      table.foodId,
      table.sortOrder,
    ),
  ],
);
