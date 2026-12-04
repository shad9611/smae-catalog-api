import {
  boolean,
  pgTable,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const measurementUnits = pgTable(
  "measurement_units",
  {
    id: uuid("id").primaryKey(),
    code: varchar("code", { length: 50 }).notNull(),
    name: varchar("name", { length: 100 }).notNull(),
    symbol: varchar("symbol", { length: 30 }),
    dimension: varchar("dimension", { length: 40 }),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [uniqueIndex("measurement_units_code_unique").on(table.code)],
);
