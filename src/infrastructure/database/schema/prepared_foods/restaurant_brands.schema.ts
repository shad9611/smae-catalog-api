import {
  integer,
  pgTable,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { catalogEditions } from "../catalog_editions.schema.js";

export const restaurantBrands = pgTable(
  "restaurant_brands",
  {
    id: uuid("id").primaryKey(),
    editionId: uuid("edition_id")
      .notNull()
      .references(() => catalogEditions.id),
    name: varchar("name", { length: 160 }).notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    uniqueIndex("restaurant_brands_edition_id_name_unique").on(
      table.editionId,
      table.name,
    ),
  ],
);
