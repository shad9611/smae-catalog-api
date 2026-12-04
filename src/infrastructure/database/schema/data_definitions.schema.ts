import {
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { catalogEditions } from "./catalog_editions.schema.js";
import { dataValueTypeEnum } from "./enums.schema.js";

export const dataDefinitions = pgTable(
  "data_definitions",
  {
    id: uuid("id").primaryKey(),
    editionId: uuid("edition_id")
      .notNull()
      .references(() => catalogEditions.id),
    code: varchar("code", { length: 80 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    unitLabel: varchar("unit_label", { length: 40 }),
    valueType: dataValueTypeEnum("value_type").notNull().default("numeric"),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    uniqueIndex("data_definitions_edition_id_code_unique").on(
      table.editionId,
      table.code,
    ),
  ],
);
