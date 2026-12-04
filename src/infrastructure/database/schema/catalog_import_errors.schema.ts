import {
  index,
  integer,
  pgTable,
  text,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { catalogImportBatches } from "./catalog_import_batches.schema.js";

export const catalogImportErrors = pgTable(
  "catalog_import_errors",
  {
    id: uuid("id").primaryKey(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => catalogImportBatches.id),
    rowNumber: integer("row_number").notNull(),
    columnName: varchar("column_name", { length: 120 }).notNull(),
    fieldName: varchar("field_name", { length: 120 }),
    errorCode: varchar("error_code", { length: 80 }).notNull(),
    message: text("message").notNull(),
    rawValue: text("raw_value"),
  },
  (table) => [
    index("catalog_import_errors_batch_id_row_number_idx").on(
      table.batchId,
      table.rowNumber,
    ),
    index("catalog_import_errors_batch_id_column_name_idx").on(
      table.batchId,
      table.columnName,
    ),
  ],
);
