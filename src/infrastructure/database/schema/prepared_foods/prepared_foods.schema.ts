import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { catalogSections } from "../catalog_sections.schema.js";
import { preparedFoodTypeEnum } from "../enums.schema.js";
import { restaurantBrands } from "./restaurant_brands.schema.js";

export const preparedFoods = pgTable(
  "prepared_foods",
  {
    id: uuid("id").primaryKey(),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => catalogSections.id),
    brandId: uuid("brand_id").references(() => restaurantBrands.id),
    type: preparedFoodTypeEnum("type").notNull(),
    name: varchar("name", { length: 240 }).notNull(),
    sourcePage: integer("source_page"),
    sourceRowOrder: integer("source_row_order"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("prepared_foods_section_id_source_row_order_idx").on(
      table.sectionId,
      table.sourceRowOrder,
    ),
    index("prepared_foods_brand_id_name_idx").on(table.brandId, table.name),
  ],
);
