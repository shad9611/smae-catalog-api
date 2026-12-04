import { numeric, pgTable, text, uuid, varchar } from "drizzle-orm/pg-core";

import { measurementUnits } from "../measurement_units.schema.js";
import { preparedFoods } from "./prepared_foods.schema.js";

export const preparedFoodPortions = pgTable("prepared_food_portions", {
  id: uuid("id").primaryKey(),
  preparedFoodId: uuid("prepared_food_id")
    .notNull()
    .references(() => preparedFoods.id),
  portionQuantity: numeric("portion_quantity", { precision: 12, scale: 4 }),
  portionQuantityText: varchar("portion_quantity_text", { length: 80 }),
  unitId: uuid("unit_id").references(() => measurementUnits.id),
  portionLabel: varchar("portion_label", { length: 160 }),
  energyKcal: numeric("energy_kcal", { precision: 12, scale: 4 }),
  proteinG: numeric("protein_g", { precision: 12, scale: 4 }),
  lipidsG: numeric("lipids_g", { precision: 12, scale: 4 }),
  carbohydratesG: numeric("carbohydrates_g", { precision: 12, scale: 4 }),
  sourceNotes: text("source_notes"),
});
